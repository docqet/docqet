package commands

import (
	"errors"
	"fmt"
	"net/url"

	"github.com/urfave/cli/v3"

	"github.com/docqet/docqet/api/internal/storage"
	storagelocal "github.com/docqet/docqet/api/internal/storage/local"
	storagememory "github.com/docqet/docqet/api/internal/storage/memory"
	storages3 "github.com/docqet/docqet/api/internal/storage/s3"
)

// defaultStorageDir is where the server keeps uploaded files when
// STORAGE_LOCAL_DIR is unset: beside its SQLite database's default.
const defaultStorageDir = "data/objects"

// storageFlags are where the server keeps the files people upload. Each is
// in the configuration file too: --storage-provider is provider under storage.
func storageFlags() []cli.Flag {
	return []cli.Flag{
		&cli.StringFlag{
			Name:    "storage-provider",
			Usage:   "the `PROVIDER` the server keeps uploaded files in: local, a directory; s3, any S3-compatible bucket; or memory, lost when it stops",
			Value:   string(storage.ProviderLocal),
			Sources: cli.EnvVars("STORAGE_PROVIDER"),
		},
		&cli.StringFlag{
			Name:    "storage-local-dir",
			Usage:   "the `DIR` the local provider keeps files in, made if it isn't there",
			Value:   defaultStorageDir,
			Sources: cli.EnvVars("STORAGE_LOCAL_DIR"),
		},
		&cli.StringFlag{
			Name:    "s3-endpoint",
			Usage:   "the S3-compatible service's `URL`, such as https://nyc3.digitaloceanspaces.com. Unset, it's Amazon S3's for the region",
			Sources: cli.EnvVars("S3_ENDPOINT"),
		},
		&cli.StringFlag{
			Name:    "s3-region",
			Usage:   "the bucket's `REGION`. Services without regions take the default",
			Value:   "us-east-1",
			Sources: cli.EnvVars("S3_REGION"),
		},
		&cli.StringFlag{
			Name:    "s3-bucket",
			Usage:   "the `BUCKET` files are kept in, which has to be there already, and private. Required with s3",
			Sources: cli.EnvVars("S3_BUCKET"),
		},
		&cli.StringFlag{
			Name:    "s3-access-key-id",
			Usage:   "the `ID` of an access key that can read, write and delete in the bucket, and list it. Required with s3",
			Sources: cli.EnvVars("S3_ACCESS_KEY_ID"),
		},
		&cli.StringFlag{
			Name:    "s3-secret-access-key",
			Usage:   "the access key's `SECRET`, required with s3: set S3_SECRET_ACCESS_KEY rather than pass it here",
			Sources: cli.EnvVars("S3_SECRET_ACCESS_KEY"),
		},
		&cli.BoolFlag{
			Name:    "s3-use-path-style",
			Usage:   "name the bucket in the URL's path rather than its host, as MinIO needs",
			Sources: cli.EnvVars("S3_USE_PATH_STYLE"),
		},
	}
}

// objectStorage builds the object store storageFlags name, or refuses one
// that isn't fully set up. When nothing the server does keeps files, it only
// checks them: the default makes no directory, and there's no store.
func objectStorage(cmd *cli.Command, used bool) (storage.Provider, error) {
	var (
		p   storage.Provider
		err error
	)
	switch storage.ProviderName(cmd.String("storage-provider")) {
	case storage.ProviderMemory:
		p = storagememory.NewProvider()
	case storage.ProviderLocal:
		if !used {
			return nil, nil
		}
		if p, err = storagelocal.NewProvider(cmd.String("storage-local-dir")); err != nil {
			return nil, fmt.Errorf("the local storage provider: %w (check STORAGE_LOCAL_DIR)", err)
		}
	case storage.ProviderS3:
		if cmd.String("s3-bucket") == "" || cmd.String("s3-access-key-id") == "" || cmd.String("s3-secret-access-key") == "" {
			return nil, errors.New("the s3 storage provider needs S3_BUCKET, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY")
		}
		if endpoint := cmd.String("s3-endpoint"); endpoint != "" {
			if u, err := url.Parse(endpoint); err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Hostname() == "" {
				return nil, errors.New("S3_ENDPOINT, or endpoint under s3 in the configuration file, isn't an http or https address")
			}
		}
		if p, err = storages3.NewProvider(storages3.Options{
			Endpoint:        cmd.String("s3-endpoint"),
			Region:          cmd.String("s3-region"),
			Bucket:          cmd.String("s3-bucket"),
			AccessKeyID:     cmd.String("s3-access-key-id"),
			SecretAccessKey: cmd.String("s3-secret-access-key"),
			UsePathStyle:    cmd.Bool("s3-use-path-style"),
		}); err != nil {
			return nil, fmt.Errorf("the s3 storage provider: %w", err)
		}
	default:
		return nil, errors.New("STORAGE_PROVIDER, or provider under storage in the configuration file, isn't local, s3 or memory")
	}
	if !used {
		return nil, nil
	}
	return p, nil
}
