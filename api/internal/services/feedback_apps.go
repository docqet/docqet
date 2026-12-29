package services

import (
	"errors"
	"fmt"
	"math"
	"net/netip"
	"slices"
	"sync"
	"time"

	"github.com/docqet/docqet/api/internal/config"
	"github.com/docqet/docqet/api/internal/state"
)

// ErrAppNotLetIn is returned for feedback that isn't from an app the team has
// let in. What it wraps says why, for whoever sets the app up.
var ErrAppNotLetIn = errors.New("services: app not let in")

// TooMuchFeedbackError is returned when an address has sent as much feedback
// as it can for now.
type TooMuchFeedbackError struct {
	// RetryAfter is how long until it can send more.
	RetryAfter time.Duration
}

func (e *TooMuchFeedbackError) Error() string {
	return fmt.Sprintf("services: too much feedback from one address, for another %s", e.RetryAfter.Round(time.Second))
}

const (
	// dataWindow is how long what an address sent counts toward its data.
	dataWindow = time.Hour
	// sweepEvery is how often addresses with nothing left to count are let go.
	sweepEvery = time.Minute
)

// FeedbackApps says which apps can send feedback and show updates, and how
// much feedback one address can send. What each address has sent is kept in memory, so it starts over with
// the server, and each server counts its own.
type FeedbackApps struct {
	byKey  map[string]config.App
	limits config.AddressLimits
	now    func() time.Time

	mu    sync.Mutex
	sent  map[netip.Prefix]*sentFrom
	swept time.Time
}

// sentFrom is what an address has sent: how many pieces it has left, as of
// when, and how much data since its hour began.
type sentFrom struct {
	left  float64
	asOf  time.Time
	bytes int64
	since time.Time
}

// NewFeedbackApps returns a FeedbackApps that lets in the apps c lists.
func NewFeedbackApps(c config.Feedback) *FeedbackApps {
	a := &FeedbackApps{byKey: map[string]config.App{}, limits: c.PerAddress, now: time.Now, sent: map[netip.Prefix]*sentFrom{}}
	for _, app := range c.Apps {
		for _, key := range app.Keys {
			a.byKey[key] = app
		}
	}
	return a
}

// LetIn returns the ID of the app whose key it is, or ErrAppNotLetIn when no
// app has it, or the app doesn't run on site, isn't project's or can't send
// feedback. A key is
// public, so this says which app it is, not that nobody is pretending.
// docqet:implements rule:feedback-from-the-team-or-its-apps
// docqet:tradeoff tradeoff:app-keys-are-public
func (a *FeedbackApps) LetIn(key, site string, project state.ProjectKey) (string, error) {
	app, ok := a.byKey[key]
	switch {
	case !ok:
		return "", fmt.Errorf("%w: no app has this key", ErrAppNotLetIn)
	case !slices.Contains(app.Sites, site):
		return app.ID, fmt.Errorf("%w: this site isn't one the app runs on", ErrAppNotLetIn)
	case app.Project != project:
		return app.ID, fmt.Errorf("%w: the app's key is for another project", ErrAppNotLetIn)
	case !app.SendsFeedback:
		return app.ID, fmt.Errorf("%w: the app isn't allowed to send feedback", ErrAppNotLetIn)
	}
	return app.ID, nil
}

// ShowsUpdates reports whether key is that of an app that's project and can
// show its updates, wherever it runs, which is all it takes to read what the
// project's users can.
// docqet:tradeoff tradeoff:app-keys-are-public
func (a *FeedbackApps) ShowsUpdates(key string, project state.ProjectKey) bool {
	app, ok := a.byKey[key]
	return ok && app.Project == project && app.ShowsUpdates
}

// Count counts a piece of feedback of this many bytes from address, or
// returns a TooMuchFeedbackError, having counted nothing, when it's past what
// the address can send.
// docqet:implements capability:take-feedback-in-an-app
// docqet:tradeoff tradeoff:feedback-storage-uncapped
func (a *FeedbackApps) Count(address netip.Addr, bytes int64) error {
	a.mu.Lock()
	defer a.mu.Unlock()
	now := a.now()
	a.sweep(now)

	from := network(address)
	s, ok := a.sent[from]
	if !ok {
		s = &sentFrom{left: float64(a.limits.Burst), asOf: now, since: now}
		a.sent[from] = s
	}
	s.left, s.asOf = a.leftAt(s, now), now
	if now.Sub(s.since) >= dataWindow {
		s.bytes, s.since = 0, now
	}
	if s.left < 1 {
		return &TooMuchFeedbackError{RetryAfter: time.Duration((1 - s.left) / float64(a.limits.PerMinute) * float64(time.Minute))}
	}
	if s.bytes+bytes > a.limits.DataPerHour {
		return &TooMuchFeedbackError{RetryAfter: s.since.Add(dataWindow).Sub(now)}
	}
	s.left--
	s.bytes += bytes
	return nil
}

// leftAt is how many pieces s has left at now, having gained some since it
// was last worked out.
func (a *FeedbackApps) leftAt(s *sentFrom, now time.Time) float64 {
	return math.Min(float64(a.limits.Burst), s.left+now.Sub(s.asOf).Minutes()*float64(a.limits.PerMinute))
}

// sweep lets go of addresses that are back to having sent nothing, so what's
// kept is only who has sent something lately.
func (a *FeedbackApps) sweep(now time.Time) {
	if now.Sub(a.swept) < sweepEvery {
		return
	}
	a.swept = now
	for from, s := range a.sent {
		if a.leftAt(s, now) >= float64(a.limits.Burst) && now.Sub(s.since) >= dataWindow {
			delete(a.sent, from)
		}
	}
}

// network is what counts as one address: an IPv4 address, or the 64 bits of
// an IPv6 one that a single home or device is usually given.
func network(address netip.Addr) netip.Prefix {
	bits := address.BitLen()
	if address.Is6() {
		bits = 64
	}
	p, _ := address.WithZone("").Prefix(bits)
	return p
}
