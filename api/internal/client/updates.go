package client

import (
	"context"
	"net/http"
	"net/url"
	"time"
)

// Update is what an app's users are told about one change, as the team sees
// it.
type Update struct {
	ID       string       `json:"id"`
	Project  string       `json:"project"`
	Kind     string       `json:"kind"`
	Title    string       `json:"title"`
	Body     string       `json:"body"`
	Files    []UpdateFile `json:"files"`
	Docs     []string     `json:"docs"`
	Answers  []string     `json:"answers"`
	AskedFor bool         `json:"askedFor"`
	Commits  []string     `json:"commits"`
	// PublishWhenLive is whether it's published once its commits are live.
	PublishWhenLive bool      `json:"publishWhenLive"`
	Release         *string   `json:"release"`
	DraftedBy       string    `json:"draftedBy"`
	PublishedBy     string    `json:"publishedBy"`
	CreatedAt       time.Time `json:"createdAt"`
	// PublishedAt is nil while it's a draft.
	PublishedAt *time.Time `json:"publishedAt"`
}

// UpdateFile is an image or video on an update, which is the object with its
// ID.
type UpdateFile struct {
	ObjectID    string `json:"objectId"`
	Name        string `json:"name"`
	Description string `json:"description"`
	Size        int64  `json:"size"`
	Video       bool   `json:"video"`
}

// UpdateChange is what to change of an update, or what a new one says. Project
// is only for a new one. Anything nil stays as it is, and an empty Release is
// none.
type UpdateChange struct {
	Project         string    `json:"project,omitempty"`
	Kind            *string   `json:"kind,omitempty"`
	Title           *string   `json:"title,omitempty"`
	Body            *string   `json:"body,omitempty"`
	Docs            *[]string `json:"docs,omitempty"`
	Answers         *[]string `json:"answers,omitempty"`
	AskedFor        *bool     `json:"askedFor,omitempty"`
	Commits         *[]string `json:"commits,omitempty"`
	PublishWhenLive *bool     `json:"publishWhenLive,omitempty"`
	Release         *string   `json:"release,omitempty"`
}

// Release is a named set of updates that go out together. What's in it is
// every update that names it.
type Release struct {
	ID          string     `json:"id"`
	Project     string     `json:"project"`
	Name        string     `json:"name"`
	Intro       string     `json:"intro"`
	CreatedAt   time.Time  `json:"createdAt"`
	PublishedAt *time.Time `json:"publishedAt"`
}

// ListUpdates returns all of a product's updates, newest first.
func (c *Client) ListUpdates(ctx context.Context, product string) ([]Update, error) {
	return listAll[Update](ctx, c, updatesPath(product))
}

// ListReleases returns all of a product's releases, newest first.
func (c *Client) ListReleases(ctx context.Context, product string) ([]Release, error) {
	return listAll[Release](ctx, c, releasesPath(product))
}

// DraftUpdate keeps a new update as a draft, or returns ErrNotFound when
// nothing's been applied for its project.
func (c *Client) DraftUpdate(ctx context.Context, product string, u UpdateChange) (Update, error) {
	var out Update
	_, err := c.do(ctx, http.MethodPost, updatesPath(product), u, &out)
	return out, err
}

// EditUpdate changes an update.
func (c *Client) EditUpdate(ctx context.Context, product, id string, change UpdateChange) (Update, error) {
	var out Update
	_, err := c.do(ctx, http.MethodPatch, updatesPath(product)+"/"+url.PathEscape(id), change, &out)
	return out, err
}

// AttachFile uploads an image or video of project's and puts it on an update,
// published or not. When the update can't take it, it isn't kept.
func (c *Client) AttachFile(ctx context.Context, product, project, id, name, description string, data []byte) error {
	objects := "/products/" + url.PathEscape(product) + "/objects"
	var object struct {
		ID string `json:"id"`
	}
	if _, err := c.do(ctx, http.MethodPost, objects+"?"+url.Values{"project": {project}, "name": {name}}.Encode(), data, &object); err != nil {
		return err
	}
	_, err := c.do(ctx, http.MethodPost, updatesPath(product)+"/"+url.PathEscape(id)+"/files", map[string]string{"objectId": object.ID, "description": description}, nil)
	if err != nil {
		_, _ = c.do(context.WithoutCancel(ctx), http.MethodDelete, objects+"/"+url.PathEscape(object.ID), nil, nil)
	}
	return err
}

// PublishUpdate shows an update to the app's users, and closes the feedback it
// answers when closeFeedback says to.
func (c *Client) PublishUpdate(ctx context.Context, product, id string, closeFeedback bool) error {
	return c.publish(ctx, updatesPath(product)+"/"+url.PathEscape(id), closeFeedback)
}

// TakeBackUpdate makes an update a draft again.
func (c *Client) TakeBackUpdate(ctx context.Context, product, id string) error {
	return c.takeBack(ctx, updatesPath(product)+"/"+url.PathEscape(id))
}

// StartRelease keeps a new release as a draft.
func (c *Client) StartRelease(ctx context.Context, product, project, name, intro string) (Release, error) {
	var out Release
	_, err := c.do(ctx, http.MethodPost, releasesPath(product), map[string]string{"project": project, "name": name, "intro": intro}, &out)
	return out, err
}

// PublishRelease shows a release to the app's users, with every update in it.
func (c *Client) PublishRelease(ctx context.Context, product, id string, closeFeedback bool) error {
	return c.publish(ctx, releasesPath(product)+"/"+url.PathEscape(id), closeFeedback)
}

// TakeBackRelease makes a release, and every update in it, drafts again.
func (c *Client) TakeBackRelease(ctx context.Context, product, id string) error {
	return c.takeBack(ctx, releasesPath(product)+"/"+url.PathEscape(id))
}

func (c *Client) publish(ctx context.Context, path string, closeFeedback bool) error {
	_, err := c.do(ctx, http.MethodPost, path+"/publish", map[string]bool{"closeFeedback": closeFeedback}, nil)
	return err
}

func (c *Client) takeBack(ctx context.Context, path string) error {
	_, err := c.do(ctx, http.MethodPost, path+"/take-back", struct{}{}, nil)
	return err
}

func updatesPath(product string) string  { return "/products/" + url.PathEscape(product) + "/updates" }
func releasesPath(product string) string { return "/products/" + url.PathEscape(product) + "/releases" }
