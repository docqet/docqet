// Package s3 implements storage.Provider on an S3-compatible bucket: Amazon
// S3, DigitalOcean Spaces, Cloudflare R2, or MinIO, each reached at its own
// endpoint with an access key.
package s3

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	awshttp "github.com/aws/aws-sdk-go-v2/aws/transport/http"
	"github.com/aws/aws-sdk-go-v2/credentials"
	s3sdk "github.com/aws/aws-sdk-go-v2/service/s3"
	"github.com/aws/aws-sdk-go-v2/service/s3/types"

	"github.com/docqet/docqet/api/internal/storage"
)

// Options configures the bucket and how to reach it.
type Options struct {
	// Endpoint is the service's URL, such as
	// "https://nyc3.digitaloceanspaces.com" or "http://minio:9000". Empty
	// means Amazon S3's own endpoint for Region.
	Endpoint string

	// Region is the bucket's region. Services without regions of their own,
	// such as Spaces and MinIO, accept "us-east-1".
	Region string

	// Bucket is the bucket objects are stored in. It must already exist.
	Bucket string

	// AccessKeyID and SecretAccessKey are the access key's.
	AccessKeyID     string
	SecretAccessKey string

	// UsePathStyle addresses the bucket in the path (endpoint/bucket/key)
	// rather than the host (bucket.endpoint/key), as MinIO needs.
	UsePathStyle bool
}

// responseTimeout bounds how long a call waits for the service to start
// answering once the request is sent, so a stalled bucket fails the call
// rather than hanging it. It doesn't bound the transfer itself, so large
// objects still upload and stream in full; TLS has the SDK's own timeout.
const responseTimeout = 30 * time.Second

// connectTimeout bounds each attempt to connect to the service. The SDK
// tries a call three times, so with its own 30 seconds an unreachable service
// kept someone waiting a minute and a half before the call failed.
const connectTimeout = 5 * time.Second

// Provider is the S3-compatible implementation of storage.Provider.
type Provider struct {
	client *s3sdk.Client
	bucket string
}

var _ storage.Provider = (*Provider)(nil)

// NewProvider returns a Provider for the bucket opts describes. It doesn't
// connect: a wrong endpoint or key shows up as errors from its methods.
func NewProvider(opts Options) (*Provider, error) {
	switch {
	case opts.Region == "":
		return nil, errors.New("s3: a region is required")
	case opts.Bucket == "":
		return nil, errors.New("s3: a bucket is required")
	case opts.AccessKeyID == "" || opts.SecretAccessKey == "":
		return nil, errors.New("s3: an access key ID and secret are required")
	}

	httpClient := awshttp.NewBuildableClient().WithTransportOptions(func(t *http.Transport) {
		t.ResponseHeaderTimeout = responseTimeout
	}).WithDialerOptions(func(d *net.Dialer) {
		d.Timeout = connectTimeout
	})
	client := s3sdk.New(s3sdk.Options{
		HTTPClient:   httpClient,
		Region:       opts.Region,
		Credentials:  credentials.NewStaticCredentialsProvider(opts.AccessKeyID, opts.SecretAccessKey, ""),
		UsePathStyle: opts.UsePathStyle,
		// Checksums only where the operation requires them: the SDK's
		// default adds them to every request, which some S3-compatible
		// services reject.
		RequestChecksumCalculation: aws.RequestChecksumCalculationWhenRequired,
		ResponseChecksumValidation: aws.ResponseChecksumValidationWhenRequired,
	}, func(o *s3sdk.Options) {
		if opts.Endpoint != "" {
			o.BaseEndpoint = aws.String(opts.Endpoint)
		}
	})
	return &Provider{client: client, bucket: opts.Bucket}, nil
}

func (p *Provider) Name() storage.ProviderName {
	return storage.ProviderS3
}

// Ping checks that the bucket exists and the access key can reach it.
func (p *Provider) Ping(ctx context.Context) error {
	if _, err := p.client.HeadBucket(ctx, &s3sdk.HeadBucketInput{Bucket: aws.String(p.bucket)}); err != nil {
		return fmt.Errorf("s3: head bucket %s: %w", p.bucket, err)
	}
	return nil
}

func (p *Provider) Put(ctx context.Context, key string, body io.ReadSeeker, size int64, contentType string) error {
	_, err := p.client.PutObject(ctx, &s3sdk.PutObjectInput{
		Bucket:        aws.String(p.bucket),
		Key:           aws.String(key),
		Body:          body,
		ContentLength: aws.Int64(size),
		ContentType:   aws.String(contentType),
	})
	if err != nil {
		return fmt.Errorf("s3: put %s: %w", key, err)
	}
	return nil
}

func (p *Provider) Get(ctx context.Context, key string) (io.ReadCloser, error) {
	out, err := p.client.GetObject(ctx, &s3sdk.GetObjectInput{
		Bucket: aws.String(p.bucket),
		Key:    aws.String(key),
	})
	if err != nil {
		if notFound(err) {
			return nil, storage.ErrNotFound
		}
		return nil, fmt.Errorf("s3: get %s: %w", key, err)
	}
	return out.Body, nil
}

// Delete succeeds for a missing key, as S3's DeleteObject does.
func (p *Provider) Delete(ctx context.Context, key string) error {
	_, err := p.client.DeleteObject(ctx, &s3sdk.DeleteObjectInput{
		Bucket: aws.String(p.bucket),
		Key:    aws.String(key),
	})
	if err != nil && !notFound(err) {
		return fmt.Errorf("s3: delete %s: %w", key, err)
	}
	return nil
}

// notFound reports whether err says there is no object at the key: S3's
// NoSuchKey, or a bare 404 from a service that doesn't name it.
func notFound(err error) bool {
	var noSuchKey *types.NoSuchKey
	if errors.As(err, &noSuchKey) {
		return true
	}
	var response *awshttp.ResponseError
	return errors.As(err, &response) && response.HTTPStatusCode() == http.StatusNotFound
}
