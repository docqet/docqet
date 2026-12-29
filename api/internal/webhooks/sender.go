// Package webhooks tells other tools when something happens on the server, by
// sending each event to the addresses its configuration gives. It follows
// Standard Webhooks (https://www.standardwebhooks.com), so a receiver can
// check what it gets with that specification's own libraries.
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
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	standardwebhooks "github.com/standard-webhooks/standard-webhooks/libraries/go"

	"github.com/docqet/docqet/api/internal/repositories"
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

// errGone is a receiver saying, with 410, that it wants nothing more.
var errGone = errors.New("the receiver answered 410 Gone")

// Webhook is one address to send events to. Every request is signed with each
// of Secrets, so a receiver can move from an old one to a new one.
type Webhook struct {
	ID      string
	URL     string
	Secrets []string
	// Events are the types of event it's sent.
	Events []string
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
// every attempt, so a receiver can tell one it already has.
type event struct {
	id   string
	kind string
	body []byte
}

// NewSender returns a Sender to hooks, and starts sending. publicURL is the
// server's address as people reach it, for links to files, or empty. Close
// stops it. It returns an error for a secret it can't sign with.
func NewSender(logger *slog.Logger, publicURL string, hooks []Webhook) (*Sender, error) {
	return newSender(logger, publicURL, hooks, retryWaits)
}

func newSender(logger *slog.Logger, publicURL string, hooks []Webhook, waits []time.Duration) (*Sender, error) {
	s := &Sender{
		logger: logger, publicURL: strings.TrimRight(publicURL, "/"), waits: waits,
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
	s.send(FeedbackReceived, f.GivenAt, newFeedbackReceived(f, s.publicURL))
}

// send queues an event for each webhook that asks for its type.
func (s *Sender) send(kind string, at time.Time, data any) {
	e := event{id: uuid.Must(uuid.NewV7()).String(), kind: kind}
	var err error
	if e.body, err = json.Marshal(payload{Type: kind, Timestamp: at.UTC(), Data: data}); err != nil {
		s.logger.Error("event not sent", "event", e.id, "type", kind, "error", err)
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, h := range s.hooks {
		if !slices.Contains(h.Events, kind) {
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
// attempt failed, or errGone.
func (s *Sender) deliver(h *hook, e event) error {
	for attempt := 0; ; attempt++ {
		err := s.attempt(h, e)
		if err == nil {
			s.logger.Info("event sent", "webhook", h.ID, "event", e.id, "type", e.kind, "attempt", attempt+1)
			return nil
		}
		if errors.Is(err, errGone) || attempt == len(s.waits) || s.sending.Err() != nil {
			return err
		}
		s.logger.Warn("event not sent, trying again", "webhook", h.ID, "event", e.id, "type", e.kind, "attempt", attempt+1, "retry_in", s.waits[attempt], "error", err)
		select {
		case <-time.After(s.waits[attempt]):
		case <-s.sending.Done():
			return err
		}
	}
}

// attempt sends e to h once. Only an answer from 200 to 299 is a success. The
// signature covers when this attempt was made, so an old request can't be sent
// again by someone else.
// docqet:tradeoff tradeoff:webhooks-reach-any-address
func (s *Sender) attempt(h *hook, e event) error {
	r, err := http.NewRequestWithContext(s.sending, http.MethodPost, h.URL, bytes.NewReader(e.body))
	if err != nil {
		return withoutURL(err)
	}
	now := time.Now()
	signatures := make([]string, len(h.signers))
	for i, signer := range h.signers {
		if signatures[i], err = signer.Sign(e.id, now, e.body); err != nil {
			return err
		}
	}
	r.Header.Set("Content-Type", "application/json")
	r.Header.Set("User-Agent", "Docqet")
	r.Header.Set(standardwebhooks.HeaderWebhookID, e.id)
	r.Header.Set(standardwebhooks.HeaderWebhookTimestamp, strconv.FormatInt(now.Unix(), 10))
	r.Header.Set(standardwebhooks.HeaderWebhookSignature, strings.Join(signatures, " "))
	resp, err := s.client.Do(r)
	if err != nil {
		return withoutURL(err)
	}
	defer func() { _ = resp.Body.Close() }()
	// Reading a short answer lets the connection be used again.
	_, _ = io.CopyN(io.Discard, resp.Body, 4<<10)
	switch {
	case resp.StatusCode == http.StatusGone:
		return errGone
	case resp.StatusCode < 200 || resp.StatusCode > 299:
		return fmt.Errorf("the receiver answered %d", resp.StatusCode)
	}
	return nil
}

func (s *Sender) lost(h *hook, e event, err error) {
	s.logger.Error("event lost", "webhook", h.ID, "event", e.id, "type", e.kind, "error", err)
}

// withoutURL is err without the address it was for, which can hold a secret.
func withoutURL(err error) error {
	var wrong *url.Error
	if errors.As(err, &wrong) {
		return wrong.Err
	}
	return err
}
