//go:build integration

package storage_test

import (
	"net/http"
	"os"
	"testing"

	"github.com/docqet/docqet/api/internal/storage/s3"
)

// TEST_S3_URL is an S3-compatible server that takes any key, such as
// compose.yml's ministack service.
func TestS3(t *testing.T) {
	url := os.Getenv("TEST_S3_URL")
	if url == "" {
		t.Fatal("TEST_S3_URL is unset: run `docker compose up -d --wait ministack` and set it to http://127.0.0.1:8093")
	}
	const bucket = "docqet-test"
	req, err := http.NewRequestWithContext(t.Context(), http.MethodPut, url+"/"+bucket, nil)
	if err != nil {
		t.Fatal(err)
	}
	made, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	_ = made.Body.Close()

	options := s3.Options{Endpoint: url, Region: "us-east-1", Bucket: bucket, AccessKeyID: "test", SecretAccessKey: "test", UsePathStyle: true}
	p, err := s3.NewProvider(options)
	if err != nil {
		t.Fatal(err)
	}
	if err := p.Ping(t.Context()); err != nil {
		t.Errorf("Ping: %v", err)
	}
	keepsBytes(t, p)

	options.Bucket = "not-there"
	missing, err := s3.NewProvider(options)
	if err != nil {
		t.Fatal(err)
	}
	if err := missing.Ping(t.Context()); err == nil {
		t.Error("Ping of a bucket that isn't there = nil, want an error")
	}
}
