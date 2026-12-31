package mcp

import (
	"context"
	"net/http"
	"net/url"

	sdk "github.com/modelcontextprotocol/go-sdk/mcp"
)

// adds marks a tool that makes something new or changes what only the team
// sees, and shows one that changes what users see, or that's easy to regret,
// which assistants ask about before they call it.
func adds(title string) *sdk.ToolAnnotations {
	return &sdk.ToolAnnotations{Title: title, DestructiveHint: new(false), OpenWorldHint: new(false)}
}

func shows(title string) *sdk.ToolAnnotations {
	return &sdk.ToolAnnotations{Title: title, DestructiveHint: new(true), OpenWorldHint: new(false)}
}

// What an assistant is given of feedback and updates. An error's details are,
// to fix it by. Who gave feedback, their email, the address they were at, its metadata and its files aren't needed to sort it,
// and neither is who on the team wrote an update, so none of it goes to the
// company behind the assistant.
var (
	feedbackFields = []string{"id", "project", "type", "from", "words", "summary", "page", "docs", "group", "update", "closed", "givenAt", "canBeEmailed", "error"}
	updateFields   = []string{"id", "project", "kind", "title", "body", "docs", "answers", "askedFor", "commits", "publishWhenLive", "release", "createdAt", "publishedAt"}
	releaseFields  = []string{"id", "project", "name", "intro", "createdAt", "publishedAt"}
)

type listInput struct {
	productInput
	paged
}

func (h *Handler) addFeedbackTools(s *sdk.Server) {
	sdk.AddTool(s, &sdk.Tool{Name: "list_feedback", Annotations: reads("List feedback"),
		Description: "List a product's feedback, from its users and its team: their words, its type, the docs it's about, the group it's in, whether it's closed, and, when something broke, the error's details. Who gave it is left out, but for whether they said they can be emailed: someone on the team can write to them from Docqet."}, h.lister("feedback", feedbackFields))
}

func (h *Handler) addUpdateTools(s *sdk.Server) {
	sdk.AddTool(s, &sdk.Tool{Name: "list_updates", Annotations: reads("List updates"),
		Description: "List a product's updates, what its users are told has changed: drafts, which only the team sees, and published ones, which have publishedAt."}, h.lister("updates", updateFields))
	sdk.AddTool(s, &sdk.Tool{Name: "list_releases", Annotations: reads("List releases"),
		Description: "List a product's releases, each a group of updates published together. An update names its release."}, h.lister("releases", releaseFields))
}

func (h *Handler) lister(what string, fields []string) sdk.ToolHandlerFor[listInput, any] {
	return func(ctx context.Context, req *sdk.CallToolRequest, in listInput) (*sdk.CallToolResult, any, error) {
		return h.list(ctx, req, []string{"products", in.Product, what}, in.set(url.Values{}), func(o object) object { return pick(o, fields...) })
	}
}

// send asks the API for a change, and gives what came of it.
func (h *Handler) send(ctx context.Context, req *sdk.CallToolRequest, method string, parts []string, body any, fields []string) (*sdk.CallToolResult, any, error) {
	a, err := h.call(ctx, req, method, parts, nil, body)
	if err != nil {
		return nil, nil, err
	}
	o, err := read[object](a)
	if err != nil {
		return nil, nil, err
	}
	return result(pick(o, fields...))
}

type addFeedbackInput struct {
	productInput
	Project string   `json:"project" jsonschema:"the project it's about, by its ID"`
	From    string   `json:"from" jsonschema:"user when a user said it, or team when it's the person's own"`
	Words   string   `json:"words" jsonschema:"what was said, as close to their own words as you have"`
	Type    string   `json:"type,omitempty" jsonschema:"issue, idea, question or praise"`
	Summary string   `json:"summary,omitempty" jsonschema:"what it says, in one line"`
	Docs    []string `json:"docs,omitempty" jsonschema:"the docs it's about, each as type:id"`
}

type editFeedbackInput struct {
	productInput
	ID string `json:"id" jsonschema:"the feedback's ID, from list_feedback"`
	feedbackChange
}

// feedbackChange is what an assistant can change of feedback. Its words are
// whoever gave it's, so they aren't here.
type feedbackChange struct {
	Type    *string   `json:"type,omitempty" jsonschema:"issue, idea, question or praise, or empty for none"`
	Summary *string   `json:"summary,omitempty" jsonschema:"what it says, in one line"`
	Docs    *[]string `json:"docs,omitempty" jsonschema:"every doc it's about, each as type:id, in place of those it has"`
	Closed  *bool     `json:"closed,omitempty" jsonschema:"true to close it, or false to open it again"`
	Group   *string   `json:"group,omitempty" jsonschema:"the ID of the group to put it in, or empty to take it out of its group"`
}

type groupFeedbackInput struct {
	productInput
	Name     string   `json:"name" jsonschema:"what the group is about, in a few words"`
	Feedback []string `json:"feedback" jsonschema:"the IDs of the feedback to put in it, two or more"`
}

type renameGroupInput struct {
	productInput
	ID   string `json:"id" jsonschema:"the group's ID"`
	Name string `json:"name" jsonschema:"its new name"`
}

// addFeedbackChanges adds the tools that change feedback.
// docqet:implements capability:connect-an-assistant
func (h *Handler) addFeedbackChanges(s *sdk.Server) {
	group := []string{"id", "name"}
	sdk.AddTool(s, &sdk.Tool{Name: "add_feedback", Annotations: adds("Add feedback"),
		Description: "Add feedback for the person: something a user told them, or something they noticed. Add it only when they've asked you to."},
		func(ctx context.Context, req *sdk.CallToolRequest, in addFeedbackInput) (*sdk.CallToolResult, any, error) {
			return h.send(ctx, req, http.MethodPost, []string{"products", in.Product, "feedback"}, object{
				"project": in.Project, "from": in.From, "words": in.Words, "type": in.Type, "summary": in.Summary, "docs": in.Docs, "source": "Assistant",
			}, feedbackFields)
		})
	sdk.AddTool(s, &sdk.Tool{Name: "edit_feedback", Annotations: shows("Edit feedback"),
		Description: "Sort one piece of feedback: its type, its summary, the docs it's about, the group it's in, and whether it's closed. Only what you give changes."},
		func(ctx context.Context, req *sdk.CallToolRequest, in editFeedbackInput) (*sdk.CallToolResult, any, error) {
			return h.send(ctx, req, http.MethodPatch, []string{"products", in.Product, "feedback", in.ID}, in.feedbackChange, feedbackFields)
		})
	sdk.AddTool(s, &sdk.Tool{Name: "group_feedback", Annotations: adds("Group feedback"),
		Description: "Put two or more pieces of feedback about the same thing together in a new group. To add to a group that exists, use edit_feedback."},
		func(ctx context.Context, req *sdk.CallToolRequest, in groupFeedbackInput) (*sdk.CallToolResult, any, error) {
			return h.send(ctx, req, http.MethodPost, []string{"products", in.Product, "feedback-groups"}, object{"name": in.Name, "feedback": in.Feedback}, group)
		})
	sdk.AddTool(s, &sdk.Tool{Name: "rename_feedback_group", Annotations: adds("Rename a feedback group"),
		Description: "Rename a group of feedback."},
		func(ctx context.Context, req *sdk.CallToolRequest, in renameGroupInput) (*sdk.CallToolResult, any, error) {
			return h.send(ctx, req, http.MethodPatch, []string{"products", in.Product, "feedback-groups", in.ID}, object{"name": in.Name}, group)
		})
}

// updateChange is what an assistant can write of an update.
type updateChange struct {
	Kind     *string   `json:"kind,omitempty" jsonschema:"new, improved or fixed"`
	Title    *string   `json:"title,omitempty" jsonschema:"what changed, in one line, for the app's users"`
	Body     *string   `json:"body,omitempty" jsonschema:"more about it, in Markdown with no headings, for the app's users"`
	Docs     *[]string `json:"docs,omitempty" jsonschema:"every doc it's about, each as type:id. Users never see them"`
	Answers  *[]string `json:"answers,omitempty" jsonschema:"the IDs of all the feedback it answers. Users never see them"`
	AskedFor *bool     `json:"askedFor,omitempty" jsonschema:"true to tell users that they asked for it"`
	Commits  *[]string `json:"commits,omitempty" jsonschema:"every commit it's about"`
	Release  *string   `json:"release,omitempty" jsonschema:"the ID of the release it's in, or empty for none"`
}

// updateEdit is what an assistant can change of an update that's there. Having
// one publish itself is only here, not in a draft's, since users will see it
// with nobody asked again, and only a tool that shows is asked about first.
type updateEdit struct {
	updateChange
	PublishWhenLive *bool `json:"publishWhenLive,omitempty" jsonschema:"true to have it published by itself once its commits are live, which needs the same agreement as publishing it"`
}

type draftUpdateInput struct {
	productInput
	Project string `json:"project" jsonschema:"the project whose app shows it, by its ID"`
	updateChange
}

type editUpdateInput struct {
	productInput
	ID string `json:"id" jsonschema:"the update's ID, from list_updates"`
	updateEdit
}

type releaseChange struct {
	Name  *string `json:"name,omitempty" jsonschema:"what users see it called"`
	Intro *string `json:"intro,omitempty" jsonschema:"what users read before its updates"`
}

type draftReleaseInput struct {
	productInput
	Project string `json:"project" jsonschema:"the project whose app shows it, by its ID"`
	releaseChange
}

type editReleaseInput struct {
	productInput
	ID string `json:"id" jsonschema:"the release's ID, from list_releases"`
	releaseChange
}

type publishInput struct {
	productInput
	ID            string `json:"id" jsonschema:"its ID"`
	CloseFeedback bool   `json:"closeFeedback,omitempty" jsonschema:"true to close the feedback it answers too"`
}

type takeBackInput struct {
	productInput
	ID string `json:"id" jsonschema:"its ID"`
}

// addUpdateChanges adds the tools that change updates and releases.
// docqet:implements capability:connect-an-assistant
func (h *Handler) addUpdateChanges(s *sdk.Server) {
	sdk.AddTool(s, &sdk.Tool{Name: "draft_update", Annotations: adds("Draft an update"),
		Description: "Write a new update as a draft, which only the team sees until it's published. It needs a title."},
		func(ctx context.Context, req *sdk.CallToolRequest, in draftUpdateInput) (*sdk.CallToolResult, any, error) {
			return h.send(ctx, req, http.MethodPost, []string{"products", in.Product, "updates"}, struct {
				Project string `json:"project"`
				updateChange
			}{in.Project, in.updateChange}, updateFields)
		})
	sdk.AddTool(s, &sdk.Tool{Name: "edit_update", Annotations: shows("Edit an update"),
		Description: "Change an update. Only what you give changes. If it's already published, its users see the change at once."},
		func(ctx context.Context, req *sdk.CallToolRequest, in editUpdateInput) (*sdk.CallToolResult, any, error) {
			return h.send(ctx, req, http.MethodPatch, []string{"products", in.Product, "updates", in.ID}, in.updateEdit, updateFields)
		})
	sdk.AddTool(s, &sdk.Tool{Name: "draft_release", Annotations: adds("Draft a release"),
		Description: "Start a release as a draft, to publish several updates together. Put updates in it with edit_update."},
		func(ctx context.Context, req *sdk.CallToolRequest, in draftReleaseInput) (*sdk.CallToolResult, any, error) {
			return h.send(ctx, req, http.MethodPost, []string{"products", in.Product, "releases"}, struct {
				Project string `json:"project"`
				releaseChange
			}{in.Project, in.releaseChange}, releaseFields)
		})
	sdk.AddTool(s, &sdk.Tool{Name: "edit_release", Annotations: shows("Edit a release"),
		Description: "Change a release's name or intro. If it's already published, its users see the change at once."},
		func(ctx context.Context, req *sdk.CallToolRequest, in editReleaseInput) (*sdk.CallToolResult, any, error) {
			return h.send(ctx, req, http.MethodPatch, []string{"products", in.Product, "releases", in.ID}, in.releaseChange, releaseFields)
		})
	for _, t := range []struct {
		one, all, what string
		fields         []string
	}{
		{"update", "updates", "an update", updateFields},
		{"release", "releases", "a release, with every update in it,", releaseFields},
	} {
		sdk.AddTool(s, &sdk.Tool{Name: "publish_" + t.one, Annotations: shows("Publish " + article(t.one)),
			Description: "Show " + t.what + " to the app's users, at once. Do it only once the person has agreed to publish this one."},
			func(ctx context.Context, req *sdk.CallToolRequest, in publishInput) (*sdk.CallToolResult, any, error) {
				return h.send(ctx, req, http.MethodPost, []string{"products", in.Product, t.all, in.ID, "publish"}, object{"closeFeedback": in.CloseFeedback}, t.fields)
			})
		sdk.AddTool(s, &sdk.Tool{Name: "take_back_" + t.one, Annotations: shows("Take back " + article(t.one)),
			Description: "Make " + t.what + " a draft again, so the app's users no longer see it. Do it only once the person has agreed to."},
			func(ctx context.Context, req *sdk.CallToolRequest, in takeBackInput) (*sdk.CallToolResult, any, error) {
				return h.send(ctx, req, http.MethodPost, []string{"products", in.Product, t.all, in.ID, "take-back"}, object{}, t.fields)
			})
	}
}

func article(noun string) string {
	if noun == "update" {
		return "an " + noun
	}
	return "a " + noun
}
