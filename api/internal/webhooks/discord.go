package webhooks

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"mime/multipart"
	"net/textproto"
	"strings"
	"time"
	"unicode"

	"github.com/docqet/docqet/api/internal/repositories"
)

// How many characters of each thing a message shows. Discord refuses a whole
// message when any part is too long, and these are far from its limits even
// when every character counts twice or is escaped: a summary is never over 120
// of a title's 256.
const (
	// discordWords is about a paragraph, so a long one doesn't fill the channel.
	discordWords = 350
	discordName  = 100
)

// discordKinds are how feedback of each type looks: what comes before its
// name, and the bar beside the message. Feedback with no type has "".
var discordKinds = map[string]struct {
	label string
	color int
}{
	"issue":    {"👎 Issue", 0xdc2626},
	"idea":     {"💡 Idea", 0xd97706},
	"question": {"✋ Question", 0x2563eb},
	"praise":   {"❤️ Praise", 0x047857},
	"":         {"💬 Feedback", 0x6f6982},
}

// discordImages are the images Discord shows in a message, with the name each
// is uploaded under. The name it was given can say who someone is.
var discordImages = map[string]string{
	"image/png":  "image.png",
	"image/jpeg": "image.jpg",
	"image/gif":  "image.gif",
	"image/webp": "image.webp",
}

// discordMessage is a message as Discord's webhooks take it.
type discordMessage struct {
	Embeds []discordEmbed `json:"embeds"`
	// AllowedMentions has nobody told, whatever the message says.
	AllowedMentions discordMentions     `json:"allowed_mentions"`
	Attachments     []discordAttachment `json:"attachments,omitempty"`
}

type discordMentions struct {
	Parse []string `json:"parse"`
}

// discordAttachment is a file sent with a message. ID is its place in the
// request.
type discordAttachment struct {
	ID       int    `json:"id"`
	Filename string `json:"filename"`
}

// discordEmbed is a box in a message. Its title and description can have
// formatting. Its author and footer are only ever text.
type discordEmbed struct {
	Author      discordAuthor `json:"author"`
	Title       string        `json:"title,omitempty"`
	URL         string        `json:"url,omitempty"`
	Description string        `json:"description,omitempty"`
	Color       int           `json:"color"`
	Image       *discordImage `json:"image,omitempty"`
	Footer      discordFooter `json:"footer"`
	Timestamp   time.Time     `json:"timestamp"`
}

type discordAuthor struct {
	Name string `json:"name"`
	URL  string `json:"url,omitempty"`
}

type discordImage struct {
	URL string `json:"url"`
}

type discordFooter struct {
	Text string `json:"text"`
}

// newDiscordFeedback is a message about new feedback, given at at, on the
// server at publicURL. Files stay in Docqet: it says only how many there are.
// Anyone using an app may have written what's in it, so nothing they wrote is
// a link, a mention or formatting: see plain.
// docqet:tradeoff tradeoff:message-formats-built-in
func newDiscordFeedback(f feedbackReceived, at time.Time, publicURL string) discordMessage {
	kind := discordKinds[""]
	if f.Type != nil {
		kind = discordKinds[*f.Type]
	}
	embed := discordEmbed{
		Author: discordAuthor{Name: kind.label}, Title: plain(f.Summary, discordName*2), Color: kind.color, Timestamp: at.UTC(),
	}
	if f.Page != "" {
		embed.Author.Name += " · " + cut(f.Page, discordName)
	}

	var last []string
	if publicURL != "" {
		address := publicURL + "/feedback/" + f.ID + "?product=" + f.Product
		embed.Author.URL = address
		if embed.Title != "" {
			embed.URL = address
		}
		last = append(last, "[Open in Docqet]("+address+")")
	}
	switch n := len(f.Files); n {
	case 0:
	case 1:
		last = append(last, "1 file")
	default:
		last = append(last, fmt.Sprintf("%d files", n))
	}
	embed.Description = strings.TrimSpace(plain(f.Words, discordWords) + "\n\n" + strings.Join(last, " · "))

	from := "From a user"
	if f.From == "team" {
		from = "From the team"
	}
	about := []string{cut(f.Project, discordName), from}
	if n := len(f.Docs); n > 0 {
		doc := "About " + cut(docName(f.Docs[0]), discordName)
		if n > 1 {
			doc += fmt.Sprintf(" and %d more", n-1)
		}
		about = append(about, doc)
	}
	embed.Footer.Text = strings.Join(about, " · ")
	return discordMessage{Embeds: []discordEmbed{embed}, AllowedMentions: discordMentions{Parse: []string{}}}
}

// showing is m with an image uploaded under name in it.
func (m discordMessage) showing(name string) discordMessage {
	embed := m.Embeds[0]
	embed.Image = &discordImage{URL: "attachment://" + name}
	m.Embeds = []discordEmbed{embed}
	m.Attachments = []discordAttachment{{ID: 0, Filename: name}}
	return m
}

// newDiscordEvent is message as an event's, showing the first of files that's
// an image when images is set.
func newDiscordEvent(message discordMessage, files []repositories.Object, images bool) (event, error) {
	body, err := json.Marshal(message)
	e := event{body: body, contentType: "application/json"}
	if err != nil || !images {
		return e, err
	}
	for _, o := range files {
		if name := discordImages[o.ContentType]; name != "" {
			e.image = &image{object: o, name: name}
			e.image.message, err = json.Marshal(message.showing(name))
			break
		}
	}
	return e, err
}

// upload is a request's body with i's message and its bytes, from content, and
// what type of body that is.
func (i *image) upload(content io.Reader) ([]byte, string, error) {
	var b bytes.Buffer
	form := multipart.NewWriter(&b)
	if err := form.WriteField("payload_json", string(i.message)); err != nil {
		return nil, "", err
	}
	part, err := form.CreatePart(textproto.MIMEHeader{
		"Content-Disposition": {`form-data; name="files[0]"; filename="` + i.name + `"`},
		"Content-Type":        {i.object.ContentType},
	})
	if err != nil {
		return nil, "", err
	}
	if _, err := io.Copy(part, content); err != nil {
		return nil, "", err
	}
	// Closing it writes its end, so its bytes are taken after.
	err = form.Close()
	return b.Bytes(), form.FormDataContentType(), err
}

// docName is a doc's name as its ID has it, such as "Check out" for
// capability:check-out.
func docName(ref string) string {
	id := ref[strings.LastIndexAny(ref, ":/")+1:]
	name := []rune(strings.ReplaceAll(id, "-", " "))
	if len(name) > 0 {
		name[0] = unicode.ToUpper(name[0])
	}
	return string(name)
}

// discordMarks are the characters Discord reads as formatting, links,
// mentions, emoji or times.
const discordMarks = "\\*_~`|>#-+[]()<:@"

// plain is text as Discord shows it just as it was written where it would
// read formatting, cut to limit characters.
func plain(text string, limit int) string {
	var b strings.Builder
	for _, r := range cut(text, limit) {
		if strings.ContainsRune(discordMarks, r) {
			b.WriteByte('\\')
		}
		b.WriteRune(r)
	}
	return b.String()
}

// cut is text, or as much of it as fits in limit characters with a "…".
func cut(text string, limit int) string {
	runes := []rune(text)
	if len(runes) <= limit {
		return text
	}
	return strings.TrimSpace(string(runes[:limit-1])) + "…"
}
