// Package webhooks tells other tools when something happens on the server, by
// sending each event to the addresses its configuration gives. Unless a webhook
// says otherwise it follows Standard Webhooks (https://www.standardwebhooks.com),
// so a receiver can check what it gets with that specification's own libraries.
package webhooks

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"net/url"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	standardwebhooks "github.com/standard-webhooks/standard-webhooks/libraries/go"

	"github.com/docqet/docqet/api/internal/repositories"
	"github.com/docqet/docqet/api/internal/storage"
)

const (
	// attemptTimeout is how long a receiver has to answer: the least the
	// specification suggests, since one that's slow holds up the events behind.
	attemptTimeout = 15 * time.Second
	// maxQueued is how many events wait for one webhook. It's far past a busy
	// morning's feedback, and bounds what a receiver that's down can hold in
	// memory.
	maxQueued = 500
)

// retryWaits are how long to wait before each attempt after the first. They're
// short because events wait only in memory, in turn.
var retryWaits = []time.Duration{5 * time.Second, 30 * time.Second}

// maxRetryAfter is the longest a receiver can ask to be left alone for. One
// that asks for more is given up on, since the events behind would wait too.
const maxRetryAfter = 5 * time.Minute

// How what's sent is written.
const (
	// FormatStandard is the event as JSON, signed, as Standard Webhooks has it.
	FormatStandard = "standard"
	// FormatDiscord is a message in a Discord channel. Discord checks no
	// signature: whoever has the address can post to it.
	FormatDiscord = "discord"
)

// Formats are the formats a webhook can have.
var Formats = []string{FormatStandard, FormatDiscord}

// errGone is a receiver saying it wants nothing more.
var errGone = errors.New("the receiver is gone")

// refused is a receiver's answer that isn't a success, and how long it asked
// to be left alone for, if it did.
type refused struct {
	status     int
	retryAfter time.Duration
}

func (e *refused) Error() string { return fmt.Sprintf("the receiver answered %d", e.status) }

// Webhook is one address to send events to, and how they're written. In
// FormatStandard, every request is signed with each of Secrets, so a receiver
// can move from an old one to a new one. No other format has any.
type Webhook struct {
	ID      string
	URL     string
	Format  string
	Secrets []string
	// Images is whether a message shows the first image on feedback, for
	// FormatDiscord. Discord then has a copy of it that the server can't delete.
	Images bool
	// Events are the types of event it's sent.
	Events []string
	// Products are the IDs of the products it's told about, or none for every
	// one.
	Products []string
}

// Sender sends events to webhooks in the background, so what an event is about
// never waits on a receiver, or fails with one. Each webhook has a queue of its
// own, so one that's slow or down doesn't hold up the others. Queues are in
// memory: what's still in one when the server stops is lost.
//
// It logs a webhook's ID and an event's, never the address, a secret or what
// was sent, since an address can be a secret too.
//
// A nil Sender sends nothing.
// docqet:implements capability:send-events-to-other-tools
// docqet:gap gap:events-lost-when-a-tool-is-down
type Sender struct {
	logger    *slog.Logger
	publicURL string
	files     storage.Provider
	client    *http.Client
	waits     []time.Duration
	hooks     []*hook

	// sending ends when what's left is to be given up on.
	sending context.Context
	giveUp  context.CancelFunc
	workers sync.WaitGroup

	// mu keeps an event from being queued as the queues close.
	mu     sync.Mutex
	closed bool
}

// hook is a webhook, with the events waiting for it.
type hook struct {
	Webhook
	signers []*standardwebhooks.Webhook
	queue   chan event
}

// event is one event, ready to send. Its ID is the same for every webhook and
// every attempt, so a receiver can tell one it already has. Its body is as the
// webhook it's queued for has it written.
type event struct {
	id          string
	kind        string
	body        []byte
	contentType string
	// image is one to send with it, if there is one.
	image *image
}

// image is an image to send with an event. It's read only when the event's
// turn comes, so a queue never holds any. message is the event's body as it is
// with the image, which is uploaded as name.
type image struct {
	object  repositories.Object
	name    string
	message []byte
}

// NewSender returns a Sender to hooks, and starts sending. publicURL is the
// server's address as people reach it, for links to it, or empty. files is
// where images on feedback are read from, and needed only when a webhook shows
// them. Close stops it. It returns an error for a secret it can't sign with.
func NewSender(logger *slog.Logger, publicURL string, files storage.Provider, hooks []Webhook) (*Sender, error) {
	return newSender(logger, publicURL, files, hooks, retryWaits)
}

func newSender(logger *slog.Logger, publicURL string, files storage.Provider, hooks []Webhook, waits []time.Duration) (*Sender, error) {
	s := &Sender{
		logger: logger, publicURL: strings.TrimRight(publicURL, "/"), files: files, waits: waits,
		client: &http.Client{
			Timeout: attemptTimeout,
			// What's sent goes to the address the team gave, or nowhere.
			CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
		},
	}
	for _, w := range hooks {
		h := &hook{Webhook: w, queue: make(chan event, maxQueued)}
		for i, secret := range w.Secrets {
			signer, err := standardwebhooks.NewWebhook(secret)
			if err != nil {
				return nil, fmt.Errorf("webhooks: %s: secret %d can't be used to sign", w.ID, i+1)
			}
			h.signers = append(h.signers, signer)
		}
		s.hooks = append(s.hooks, h)
	}
	s.sending, s.giveUp = context.WithCancel(context.Background())
	for _, h := range s.hooks {
		s.workers.Go(func() { s.work(h) })
	}
	return s, nil
}

// FeedbackReceived tells the webhooks that ask for it about f, which is
// already kept. It returns at once.
func (s *Sender) FeedbackReceived(f repositories.Feedback) {
	if s == nil {
		return
	}
	data := newFeedbackReceived(f, s.publicURL)
	s.send(FeedbackReceived, f.Project.Product, func(w Webhook) (event, error) {
		if w.Format == FormatDiscord {
			return newDiscordEvent(newDiscordFeedback(data, f.GivenAt, s.publicURL), f.Files, w.Images)
		}
		body, err := json.Marshal(payload{Type: FeedbackReceived, Timestamp: f.GivenAt.UTC(), Data: data})
		return event{body: body, contentType: "application/json"}, err
	})
}

// send queues an event about product for each webhook that asks for its type
// and is told about that product, as write writes it for that webhook.
func (s *Sender) send(kind, product string, write func(Webhook) (event, error)) {
	id := uuid.Must(uuid.NewV7()).String()
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, h := range s.hooks {
		if !slices.Contains(h.Events, kind) || len(h.Products) > 0 && !slices.Contains(h.Products, product) {
			continue
		}
		e, err := write(h.Webhook)
		e.id, e.kind = id, kind
		if err != nil {
			s.lost(h, e, err)
			continue
		}
		if s.closed {
			s.lost(h, e, errors.New("the server is stopping"))
			continue
		}
		select {
		case h.queue <- e:
		default:
			s.lost(h, e, errors.New("too many events are waiting for it"))
		}
	}
}

// Close stops taking events, and waits for those queued to be sent. Once ctx
// is done it gives up on the rest, logging each.
func (s *Sender) Close(ctx context.Context) {
	if s == nil {
		return
	}
	s.mu.Lock()
	if !s.closed {
		s.closed = true
		for _, h := range s.hooks {
			close(h.queue)
		}
	}
	s.mu.Unlock()
	defer context.AfterFunc(ctx, s.giveUp)()
	s.workers.Wait()
	s.giveUp()
}

// work sends h its events, one at a time, until its queue closes. One whose
// receiver says it's gone is sent nothing more.
func (s *Sender) work(h *hook) {
	gone := false
	for e := range h.queue {
		err := errGone
		if !gone {
			err = s.deliver(h, e)
			gone = errors.Is(err, errGone)
			if gone {
				s.logger.Error("webhook stopped until the server restarts: its receiver says it's gone", "webhook", h.ID)
			}
		}
		if err != nil {
			s.lost(h, e, err)
		}
	}
}

// deliver sends e to h, trying again when it fails. It returns why the last
// attempt failed, or errGone. An image that can't be read or sent never costs
// the event: it's tried again without.
func (s *Sender) deliver(h *hook, e event) error {
	next := e
	if e.image != nil {
		var err error
		if next, err = s.withImage(e); err != nil {
			s.logger.Warn("event sent without its image, which can't be read", "webhook", h.ID, "event", e.id, "type", e.kind, "error", err)
			next = e
		}
	}
	for attempt := 0; ; attempt++ {
		err := s.attempt(h, next)
		if err == nil {
			s.logger.Info("event sent", "webhook", h.ID, "event", e.id, "type", e.kind, "attempt", attempt+1)
			return nil
		}
		if errors.Is(err, errGone) || attempt == len(s.waits) || s.sending.Err() != nil {
			return err
		}
		wait := s.waits[attempt]
		no, ok := errors.AsType[*refused](err)
		if ok {
			if no.retryAfter > maxRetryAfter {
				return err
			}
			wait = max(wait, no.retryAfter)
		}
		// The image may be why it failed, unless it was only told to wait.
		if no == nil || no.status != http.StatusTooManyRequests {
			next = e
		}
		s.logger.Warn("event not sent, trying again", "webhook", h.ID, "event", e.id, "type", e.kind, "attempt", attempt+1, "retry_in", wait, "error", err)
		select {
		case <-time.After(wait):
		case <-s.sending.Done():
			return err
		}
	}
}

// withImage is e with its image in its body.
func (s *Sender) withImage(e event) (event, error) {
	content, err := s.files.Get(s.sending, e.image.object.ExternalReferenceID)
	if err != nil {
		return e, err
	}
	defer func() { _ = content.Close() }()
	e.body, e.contentType, err = e.image.upload(content)
	return e, err
}

// attempt sends e to h once. Only an answer from 200 to 299 is a success. The
// signature covers when this attempt was made, so an old request can't be sent
// again by someone else.
// docqet:tradeoff tradeoff:webhooks-reach-any-address
func (s *Sender) attempt(h *hook, e event) error {
	r, err := http.NewRequestWithContext(s.sending, http.MethodPost, h.URL, bytes.NewReader(e.body))
	if err != nil {
		return errors.New("its address can't be used")
	}
	now := time.Now()
	signatures := make([]string, len(h.signers))
	for i, signer := range h.signers {
		if signatures[i], err = signer.Sign(e.id, now, e.body); err != nil {
			return err
		}
	}
	r.Header.Set("Content-Type", e.contentType)
	r.Header.Set("User-Agent", "Docqet")
	if h.Format == FormatDiscord {
		// Without it, Discord says it took a message it didn't keep.
		q := r.URL.Query()
		q.Set("wait", "true")
		r.URL.RawQuery = q.Encode()
	} else {
		r.Header.Set(standardwebhooks.HeaderWebhookID, e.id)
		r.Header.Set(standardwebhooks.HeaderWebhookTimestamp, strconv.FormatInt(now.Unix(), 10))
		r.Header.Set(standardwebhooks.HeaderWebhookSignature, strings.Join(signatures, " "))
	}
	resp, err := s.client.Do(r)
	if err != nil {
		return withoutAddress(err, r.URL)
	}
	defer func() { _ = resp.Body.Close() }()
	// Reading a short answer lets the connection be used again.
	_, _ = io.CopyN(io.Discard, resp.Body, 4<<10)
	switch {
	case resp.StatusCode == http.StatusGone,
		// Discord blocks whoever keeps sending to a webhook that was deleted.
		h.Format == FormatDiscord && resp.StatusCode == http.StatusNotFound:
		return fmt.Errorf("%w: it answered %d", errGone, resp.StatusCode)
	case resp.StatusCode < 200 || resp.StatusCode > 299:
		return &refused{status: resp.StatusCode, retryAfter: retryAfter(resp.Header.Get("Retry-After"))}
	}
	return nil
}

// retryAfter is how long a Retry-After header in seconds asks for, or none for
// anything else.
func retryAfter(header string) time.Duration {
	seconds, err := strconv.Atoi(header)
	if err != nil || seconds < 0 {
		return 0
	}
	// Past the longest, how much longer doesn't matter, and could overflow.
	return time.Duration(min(seconds, int(maxRetryAfter/time.Second)+1)) * time.Second
}

func (s *Sender) lost(h *hook, e event, err error) {
	s.logger.Error("event lost", "webhook", h.ID, "event", e.id, "type", e.kind, "error", err)
}

// withoutAddress is why a request to u failed, without its address: some tools
// put a webhook's secret in the host's name, others in the path. What's
// underneath an error with the whole address can still name the host, such as
// one that can't be looked up, or whose certificate is another's.
func withoutAddress(err error, u *url.URL) error {
	if wrong, ok := errors.AsType[*url.Error](err); ok {
		err = wrong.Err
	}
	host := regexp.MustCompile(`(?i)` + regexp.QuoteMeta(u.Hostname()))
	return errors.New(host.ReplaceAllLiteralString(err.Error(), "its host"))
}
