package services

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"path"
	"slices"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/docqet/docqet/api/internal/repositories"
	"github.com/docqet/docqet/api/internal/state"
	"github.com/docqet/docqet/api/internal/storage"
)

var (
	// ErrObjectNotFound is returned for an object that a product doesn't have,
	// that whoever asks can't see, or whose bytes aren't in the store.
	ErrObjectNotFound = errors.New("services: object not found")
	// ErrInvalidObject is returned for a file that can't be kept.
	ErrInvalidObject = errors.New("services: invalid object")
	// ErrObjectInUse is returned for deleting an object something has.
	ErrObjectInUse = errors.New("services: object in use")
)

const (
	// MaxObjectBytes is the largest file that can be uploaded.
	MaxObjectBytes = 10 << 20
	// maxObjectName is the most characters an object's name keeps.
	maxObjectName = 255
)

// shownTypes are the images and videos every browser can show as they are.
// Anything else is kept as bytes of no known type, only ever downloaded.
var shownTypes = []string{"image/png", "image/jpeg", "image/gif", "image/webp", "video/mp4", "video/webm"}

// ObjectService keeps the files people upload. The object store holds their
// bytes, and the repository the record of each, which whatever has the file
// points to by its ID.
//
// A file's bytes are stored before its record, and deleted before it, so
// there's never a record whose bytes were never stored, and a delete that
// fails can be tried again. A failure in between can leave bytes nothing
// points to, which nobody can then reach.
type ObjectService struct {
	objects repositories.ObjectRepository
	storage storage.Provider
	states  repositories.StateRepository
	now     func() time.Time
}

// NewObjectService returns an ObjectService keeping objects' bytes in
// provider, for the projects in states.
func NewObjectService(objects repositories.ObjectRepository, provider storage.Provider, states repositories.StateRepository) *ObjectService {
	return &ObjectService{objects: objects, storage: provider, states: states, now: time.Now}
}

// Upload is a file to keep: its name as it was uploaded, and its bytes.
type Upload struct {
	Name string
	Body []byte
}

// Create keeps a file for project, which nothing has yet. It returns
// ErrInvalidObject for one that's too large, and ErrProjectNotFound.
func (s *ObjectService) Create(ctx context.Context, project state.ProjectKey, file Upload) (repositories.Object, error) {
	if _, err := s.states.GetLatestCommit(ctx, project); errors.Is(err, repositories.ErrNotFound) {
		return repositories.Object{}, ErrProjectNotFound
	} else if err != nil {
		return repositories.Object{}, err
	}
	o, err := s.put(ctx, project, file)
	if err != nil {
		return o, err
	}
	if err := s.objects.Create(ctx, o); err != nil {
		s.discard(ctx, []repositories.Object{o})
		return o, err
	}
	return o, nil
}

// Get returns one of a product's objects, or ErrObjectNotFound.
func (s *ObjectService) Get(ctx context.Context, product, id string) (repositories.Object, error) {
	o, err := s.objects.Get(ctx, product, id)
	if errors.Is(err, repositories.ErrNotFound) {
		return o, ErrObjectNotFound
	}
	return o, err
}

// Open returns o's bytes, for the caller to read and close, or
// ErrObjectNotFound when the store doesn't have them, such as after the
// server moved to another store.
func (s *ObjectService) Open(ctx context.Context, o repositories.Object) (io.ReadCloser, error) {
	body, err := s.storage.Get(ctx, o.ExternalReferenceID)
	if errors.Is(err, storage.ErrNotFound) {
		return nil, ErrObjectNotFound
	}
	return body, err
}

// Delete deletes an object nothing has, such as one uploaded for an update
// that then couldn't take it. It returns ErrObjectNotFound or ErrObjectInUse.
func (s *ObjectService) Delete(ctx context.Context, product, id string) error {
	o, err := s.Get(ctx, product, id)
	if err != nil {
		return err
	}
	used, err := s.objects.InUse(ctx, id)
	if err != nil {
		return err
	}
	if used {
		return ErrObjectInUse
	}
	if err := s.erase(ctx, o); err != nil {
		return err
	}
	return s.objects.Delete(ctx, id)
}

// put stores a file's bytes, and returns the record to keep of it. What it is
// comes from what's in it, never from what it says it is.
func (s *ObjectService) put(ctx context.Context, project state.ProjectKey, file Upload) (repositories.Object, error) {
	id := newID()
	o := repositories.Object{
		ID: id, Project: project, Provider: string(s.storage.Name()), ExternalReferenceID: objectKey(project, id),
		Name: objectName(file.Name), ContentType: http.DetectContentType(file.Body), Size: int64(len(file.Body)), CreatedAt: s.now(),
	}
	if !slices.Contains(shownTypes, o.ContentType) {
		o.ContentType = "application/octet-stream"
	}
	if o.Size > MaxObjectBytes {
		return o, fmt.Errorf("%w: %s is over %d MB", ErrInvalidObject, o.Name, MaxObjectBytes>>20)
	}
	return o, s.storage.Put(ctx, o.ExternalReferenceID, bytes.NewReader(file.Body), o.Size, o.ContentType)
}

// objectKey is the key a new object's bytes are stored under: its project's
// own prefix, so a store's files can be told apart by product and project.
// Each record keeps its key, so objects stored under another form of it are
// still found.
func objectKey(project state.ProjectKey, id string) string {
	return project.Product + "/" + project.Project + "/objects/" + id
}

// erase deletes o's bytes, before its record is deleted.
func (s *ObjectService) erase(ctx context.Context, o repositories.Object) error {
	return s.storage.Delete(ctx, o.ExternalReferenceID)
}

// discard deletes the bytes of objects whose records weren't kept, as well as
// it can: any it can't are left with nothing pointing to them.
func (s *ObjectService) discard(ctx context.Context, objects []repositories.Object) {
	for _, o := range objects {
		_ = s.erase(context.WithoutCancel(ctx), o)
	}
}

// objectName is the name an object keeps of the one it was uploaded with: its
// last part, on one line, and not too long, or "untitled" when that's nothing.
func objectName(uploaded string) string {
	name := path.Base(strings.ReplaceAll(uploaded, `\`, "/"))
	name = strings.TrimSpace(strings.Map(func(r rune) rune {
		if unicode.IsControl(r) || r == utf8.RuneError {
			return -1
		}
		return r
	}, name))
	if utf8.RuneCountInString(name) > maxObjectName {
		name = string([]rune(name)[:maxObjectName])
	}
	if name == "" || name == "." || name == "/" {
		return "untitled"
	}
	return name
}
