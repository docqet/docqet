package git

import (
	"bufio"
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os/exec"
	"path"
	"strconv"
	"strings"
	"sync"
	"time"
)

// Files is a folder's files as they were at a commit. Each is read from git
// only when it's opened, so what nobody reads, such as another project's files
// in a folder of its own, costs nothing but its name. Close it when done.
type Files struct {
	*listFS
	blobs *blobFS
}

// Close stops the git that reads the files.
func (f *Files) Close() error { return f.blobs.close() }

// Tree returns the files of dir, a folder in a repository, as they were at
// commit sha, read from git without checking anything out.
func Tree(ctx context.Context, dir, sha string) (*Files, error) {
	// Run in dir, git ls-tree lists only that folder, with paths from it.
	out, err := run(ctx, dir, "ls-tree", "-r", "-z", sha)
	if err != nil {
		return nil, err
	}
	ids := map[string]string{}
	var names []string
	for line := range strings.SplitSeq(string(out), "\x00") {
		if line == "" {
			continue
		}
		about, name, _ := strings.Cut(line, "\t")
		fields := strings.Fields(about) // mode, type and ID
		if len(fields) != 3 {
			return nil, errors.New("git ls-tree: unexpected output")
		}
		// Only files: not links, or other repositories.
		if !strings.HasPrefix(fields[0], "100") {
			continue
		}
		ids[name] = fields[2]
		names = append(names, name)
	}
	blobs, err := openBlobs(ctx, dir, ids)
	if err != nil {
		return nil, err
	}
	return &Files{listFS: newListFS(blobs, names), blobs: blobs}, nil
}

// FolderID returns the ID git has for all that's in dir at commit sha: the
// same at two commits only when nothing in it differs.
func FolderID(ctx context.Context, dir, sha string) (string, error) {
	out, err := run(ctx, dir, "rev-parse", "--verify", sha+":./")
	if err != nil {
		return "", err
	}
	return strings.TrimSpace(string(out)), nil
}

// blobFS opens files by the IDs git has for what's in them, through one
// git cat-file that answers for each in turn.
type blobFS struct {
	ids map[string]string // by name

	mu  sync.Mutex
	cmd *exec.Cmd
	in  io.WriteCloser
	out *bufio.Reader
}

func openBlobs(ctx context.Context, dir string, ids map[string]string) (*blobFS, error) {
	cmd := exec.CommandContext(ctx, "git", "cat-file", "--batch")
	cmd.Dir = dir
	in, err := cmd.StdinPipe()
	if err != nil {
		return nil, err
	}
	out, err := cmd.StdoutPipe()
	if err != nil {
		return nil, err
	}
	if err := cmd.Start(); err != nil {
		return nil, fmt.Errorf("git cat-file: %w", err)
	}
	return &blobFS{ids: ids, cmd: cmd, in: in, out: bufio.NewReader(out)}, nil
}

func (b *blobFS) close() error {
	b.mu.Lock()
	defer b.mu.Unlock()
	// With nothing more to be asked, it ends.
	_ = b.in.Close()
	return b.cmd.Wait()
}

func (b *blobFS) Open(name string) (fs.File, error) {
	id, ok := b.ids[name]
	if !ok {
		return nil, &fs.PathError{Op: "open", Path: name, Err: fs.ErrNotExist}
	}
	data, err := b.read(id)
	if err != nil {
		return nil, &fs.PathError{Op: "open", Path: name, Err: err}
	}
	return &blob{Reader: bytes.NewReader(data), info: blobInfo{name: path.Base(name), size: int64(len(data))}}, nil
}

func (b *blobFS) read(id string) ([]byte, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	if _, err := io.WriteString(b.in, id+"\n"); err != nil {
		return nil, fmt.Errorf("git cat-file: %w", err)
	}
	// It answers <id> <type> <size>, then what's in it and a line's end.
	header, err := b.out.ReadString('\n')
	if err != nil {
		return nil, fmt.Errorf("git cat-file: %w", err)
	}
	fields := strings.Fields(header)
	if len(fields) != 3 {
		return nil, fmt.Errorf("git cat-file: %s", strings.TrimSpace(header))
	}
	size, err := strconv.Atoi(fields[2])
	if err != nil {
		return nil, fmt.Errorf("git cat-file: %w", err)
	}
	data := make([]byte, size+1)
	if _, err := io.ReadFull(b.out, data); err != nil {
		return nil, fmt.Errorf("git cat-file: %w", err)
	}
	return data[:size], nil
}

type blob struct {
	*bytes.Reader
	info blobInfo
}

func (b *blob) Stat() (fs.FileInfo, error) { return b.info, nil }
func (b *blob) Close() error               { return nil }

type blobInfo struct {
	name string
	size int64
}

func (i blobInfo) Name() string       { return i.name }
func (i blobInfo) Size() int64        { return i.size }
func (i blobInfo) Mode() fs.FileMode  { return 0o644 }
func (i blobInfo) ModTime() time.Time { return time.Time{} }
func (i blobInfo) IsDir() bool        { return false }
func (i blobInfo) Sys() any           { return nil }
