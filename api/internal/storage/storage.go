// Package storage defines the boundary between the server and an object store,
// where the bytes of uploaded files live. What an object is, whose it is and
// what it's called are the server's own, kept in its database: a Provider only
// holds bytes under a key. Concrete implementations live in sub-packages, one
// per backend, and only they know its SDK.
package storage

import (
	"context"
	"errors"
	"io"
)

// ProviderName identifies an object store a Provider implementation exists
// for, as STORAGE_PROVIDER names it. It is also stored with each object, to
// say which store holds its bytes.
type ProviderName string

// ProviderMemory identifies the in-process store, held in memory, private to
// each running server and lost on restart.
const ProviderMemory ProviderName = "memory"

// ProviderLocal identifies a directory on the local disk.
const ProviderLocal ProviderName = "local"

// ProviderS3 identifies an S3-compatible bucket: Amazon S3, DigitalOcean
// Spaces, Cloudflare R2, or MinIO.
const ProviderS3 ProviderName = "s3"

// ErrNotFound is returned when nothing is stored at a key.
var ErrNotFound = errors.New("storage: object not found")

// Provider stores bytes by key.
type Provider interface {
	// Name identifies the provider.
	Name() ProviderName

	// Put stores size bytes read from body at key, as contentType,
	// replacing anything there.
	Put(ctx context.Context, key string, body io.ReadSeeker, size int64, contentType string) error

	// Get opens what is stored at key, for the caller to read and close. It
	// returns ErrNotFound when nothing is.
	Get(ctx context.Context, key string) (io.ReadCloser, error)

	// Delete removes what is stored at key. Deleting a missing key is not an
	// error.
	Delete(ctx context.Context, key string) error
}
