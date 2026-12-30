package http

import (
	"net/http"

	"github.com/klauspost/compress/gzhttp"
)

// What a response's Cache-Control says, as RFC 9111 defines it.
const (
	// NeverKept is for what the API answers: a product's docs, which only
	// someone let in may see and which can change at any time. It's said on
	// every response, since a cache on the way only knows to leave a response
	// alone by itself when its request has an Authorization header, and the
	// UI's has a cookie.
	NeverKept = "no-store"
	// AskedAgain is for what can be kept but has to be checked with the server
	// each time.
	AskedAgain = "no-cache"
	// keptForGood is for a file whose name has a hash of what's in it, so it
	// never changes: immutable, from RFC 8246, stops a browser checking it even
	// on a reload. Only the browser keeps it, not a cache on the way, since the
	// UI can be behind sign-in.
	keptForGood = "private, max-age=31536000, immutable"
)

// CacheControl says value on every response whose handler doesn't say its own.
func CacheControl(value string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Cache-Control", value)
			next.ServeHTTP(w, r)
		})
	}
}

// Compress sends what isn't compressed already with gzip or zstd, to a client
// whose Accept-Encoding takes one, as RFC 9110 has it negotiated. What's too
// small to gain from it, and part of a file, go as they are.
func Compress(next http.Handler) http.Handler {
	return compress(next)
}

var compress = func() func(http.Handler) http.HandlerFunc {
	wrap, err := gzhttp.NewWrapper(gzhttp.ContentTypeFilter(func(contentType string) bool {
		// gzhttp knows images, video and archives, but not the UI's fonts.
		return contentType != "font/woff2" && gzhttp.DefaultContentTypeFilter(contentType)
	}))
	if err != nil {
		panic(err) // Its options are fixed, so this is a mistake in them.
	}
	return wrap
}()
