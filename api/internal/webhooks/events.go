package webhooks

import (
	"time"

	"github.com/docqet/docqet/api/internal/repositories"
)

// FeedbackReceived is the type of the event for a new piece of feedback, from
// an app's user or added by the team.
const FeedbackReceived = "feedback.received"

// EventTypes are the types of event a webhook can ask for. docs/webhooks.md
// describes each, and what it holds.
var EventTypes = []string{FeedbackReceived}

// payload is the body of a request, as Standard Webhooks has it. Timestamp is
// when what it's about happened, not when it's sent.
type payload struct {
	Type      string    `json:"type"`
	Timestamp time.Time `json:"timestamp"`
	Data      any       `json:"data"`
}

// feedbackReceived is a new piece of feedback, as other tools are told of it.
// It leaves out who gave it, their email, its metadata and its error's details,
// any of which can say who a person is.
// docqet:implements rule:emails-stay-in-docqet
type feedbackReceived struct {
	ID      string   `json:"id"`
	Product string   `json:"product"`
	Project string   `json:"project"`
	From    string   `json:"from"`
	Type    *string  `json:"type"`
	Summary string   `json:"summary"`
	Words   string   `json:"words"`
	Page    string   `json:"page"`
	Address string   `json:"address"`
	Docs    []string `json:"docs"`
	Files   []file   `json:"files"`
}

// file describes a file added to feedback. URL is where someone signed in
// opens it, left out when the server doesn't know its own address.
type file struct {
	ObjectID    string `json:"objectId"`
	Name        string `json:"name"`
	ContentType string `json:"contentType"`
	Size        int64  `json:"size"`
	URL         string `json:"url,omitempty"`
}

// newFeedbackReceived is f as an event's data, on the server at publicURL.
// docqet:gap gap:attached-files-need-sign-in
func newFeedbackReceived(f repositories.Feedback, publicURL string) feedbackReceived {
	data := feedbackReceived{
		ID: f.ID, Product: f.Project.Product, Project: f.Project.Project, From: "user",
		Summary: f.Summary, Words: f.Words, Page: f.Page, Address: f.Address,
		Docs: append([]string{}, f.Docs...), Files: make([]file, len(f.Files)),
	}
	if f.FromTeam {
		data.From = "team"
	}
	if f.Type != "" {
		data.Type = &f.Type
	}
	for i, o := range f.Files {
		data.Files[i] = file{ObjectID: o.ID, Name: o.Name, ContentType: o.ContentType, Size: o.Size}
		if publicURL != "" {
			data.Files[i].URL = publicURL + "/api/v1/products/" + f.Project.Product + "/objects/" + o.ID + "/content"
		}
	}
	return data
}
