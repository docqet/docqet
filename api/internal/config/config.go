// Package config reads the server's configuration file, YAML a team keeps
// under version control, as docqet/concepts/server-configuration.md describes.
// It's read once, when the server starts, and held only in memory, so
// starting again with the same file changes nothing, and nothing the file
// defines is ever mixed with what's in the database.
package config

import (
	"encoding/base64"
	"errors"
	"fmt"
	"io"
	"maps"
	"net/netip"
	"net/url"
	"os"
	"regexp"
	"slices"
	"strconv"
	"strings"

	"go.yaml.in/yaml/v3"

	"github.com/docqet/docqet/api/internal/state"
	"github.com/docqet/docqet/api/internal/webhooks"
)

// What one address can send, where the file doesn't say. They slow a script
// down without getting in the way of an office that shares one address, all
// of it responding to the same release.
const (
	defaultBurst       = 60
	defaultPerMinute   = 5
	defaultDataPerHour = 1 << 30
	// maxPieces is the most either count can be set to, far past any use.
	maxPieces = 1_000_000
)

// Config is what the configuration file sets.
type Config struct {
	// TrustedProxies are the proxies in front of the server, believed when
	// they say which address a request came from. With none, a request comes
	// from whatever connected to the server.
	TrustedProxies []netip.Prefix
	Feedback       Feedback
	// Webhooks are where the server sends events, ordered by ID.
	Webhooks []webhooks.Webhook
	// Flags are what the file gives for the settings that are flags and
	// variables too, by the flag's name. Either wins over what's here.
	Flags map[string]string
}

// Feedback is which apps can send feedback and show updates, and how much
// feedback.
type Feedback struct {
	PerAddress AddressLimits
	// Apps are the apps let in, ordered by ID. With none, no app can do either.
	Apps []App
}

// CheckCollected refuses an app set up to collect a user's email or an error's
// details on a server with no sign-in, where anyone who can reach it could read
// them.
// docqet:implements rule:emails-and-errors-need-sign-in
func (f Feedback) CheckCollected(signIn bool) error {
	for _, app := range f.Apps {
		if !signIn && (app.KeepsEmails || app.KeepsErrorDetails) {
			return fmt.Errorf("feedback.apps.%s.collect needs sign-in, so only the team can read users' emails and errors' details: set OIDC_ISSUER too", app.ID)
		}
	}
	return nil
}

// AddressLimits bound what apps' users send from one address.
type AddressLimits struct {
	// Burst is how many pieces it can send at once, and PerMinute how many a
	// minute after that.
	Burst, PerMinute int
	// DataPerHour is how many bytes they can add up to in an hour.
	DataPerHour int64
}

// App is an app that's let in to send feedback about its project, from its
// sites, each an origin as a browser sends it, with any of its keys, and to
// show the project's updates.
type App struct {
	ID      string
	Project state.ProjectKey
	Sites   []string
	Keys    []string
	// SendsFeedback and ShowsUpdates are what it's allowed: both, unless the
	// file names one.
	SendsFeedback, ShowsUpdates bool
	// KeepsEmails and KeepsErrorDetails are what its feedback can keep about a
	// user beyond its metadata: neither, unless the file names it.
	KeepsEmails, KeepsErrorDetails bool
}

// file is the configuration file as it's written. Every value is text until
// its variables are filled in, which is after the YAML is read, so what a
// variable holds can never be read as YAML.
type file struct {
	TrustedProxies []string `yaml:"trusted-proxies"`
	Feedback       struct {
		Limits struct {
			PerAddress struct {
				Burst       *string `yaml:"burst"`
				PerMinute   *string `yaml:"per-minute"`
				DataPerHour *string `yaml:"data-per-hour"`
			} `yaml:"per-address"`
		} `yaml:"limits"`
		Apps map[string]struct {
			Product string   `yaml:"product"`
			Project string   `yaml:"project"`
			Sites   []string `yaml:"sites"`
			Keys    []string `yaml:"keys"`
			Allow   []string `yaml:"allow"`
			Collect []string `yaml:"collect"`
		} `yaml:"apps"`
	} `yaml:"feedback"`
	Webhooks map[string]struct {
		URL     string   `yaml:"url"`
		Format  *string  `yaml:"format"`
		Images  bool     `yaml:"images"`
		Secrets []string `yaml:"secrets"`
		Events  []string `yaml:"events"`
		// Products is a node to tell one left out from one left empty.
		Products yaml.Node `yaml:"products"`
	} `yaml:"webhooks"`
	Feature struct {
		Feedback struct {
			Enabled *string `yaml:"enabled"`
		} `yaml:"feedback"`
		Updates struct {
			Enabled *string `yaml:"enabled"`
		} `yaml:"updates"`
		Assistants struct {
			Enabled *string `yaml:"enabled"`
		} `yaml:"assistants"`
	} `yaml:"feature"`
	Storage struct {
		Provider *string `yaml:"provider"`
		LocalDir *string `yaml:"local-dir"`
	} `yaml:"storage"`
	Cache struct {
		Provider        *string `yaml:"provider"`
		MemoryMaxStates *string `yaml:"memory-max-states"`
	} `yaml:"cache"`
	S3 struct {
		Endpoint        *string `yaml:"endpoint"`
		Region          *string `yaml:"region"`
		Bucket          *string `yaml:"bucket"`
		AccessKeyID     *string `yaml:"access-key-id"`
		SecretAccessKey *string `yaml:"secret-access-key"`
		UsePathStyle    *string `yaml:"use-path-style"`
	} `yaml:"s3"`
}

// Load reads the configuration file at path, filling in its variables with
// lookup, such as os.LookupEnv. With no path there's no file, so everything
// has its default. A file it can't use whole is an error that says where, and
// never what a value is.
// docqet:implements capability:configure-a-server rule:no-start-on-bad-configuration rule:same-configuration-same-server rule:configuration-file-manages-its-own
// docqet:tradeoff tradeoff:configuration-read-at-start
func Load(path string, lookup func(string) (string, bool)) (Config, error) {
	var f file
	if path != "" {
		opened, err := os.Open(path) //nolint:gosec // Whoever runs the server says which file.
		if err != nil {
			return Config{}, fmt.Errorf("configuration file: %w", err)
		}
		defer func() { _ = opened.Close() }()
		if f, err = read(opened); err != nil {
			return Config{}, fmt.Errorf("configuration file %s: %w", path, err)
		}
	}
	c, err := resolve(f, values{lookup})
	if err != nil {
		return Config{}, fmt.Errorf("configuration file %s: %w", path, err)
	}
	return c, nil
}

var (
	// unknownName is a name the file hasn't, and what follows it when a
	// missing space or colon has run its value into it, which is left out.
	unknownName = regexp.MustCompile(`(?s)field ([A-Za-z0-9_-]*).* not found in type `)
	line        = regexp.MustCompile(`line \d+`)
	// quoted is a value, as the YAML library's errors have one. A name written
	// twice is in double quotes instead, and is said.
	quoted = regexp.MustCompile("(?s)`.*`")
	mapKey = regexp.MustCompile(`(?s)invalid map key: .*`)
)

// read reads the file's one YAML document, refusing any name it doesn't know.
func read(r io.Reader) (file, error) {
	var f file
	dec := yaml.NewDecoder(r)
	dec.KnownFields(true)
	if err := dec.Decode(&f); errors.Is(err, io.EOF) {
		return f, nil
	} else if err != nil {
		return f, plainly(err)
	}
	if err := dec.Decode(new(yaml.Node)); !errors.Is(err, io.EOF) {
		return f, errors.New("it has more than one YAML document, and only one is read")
	}
	return f, nil
}

// plainly is a YAML error in the file's terms: not in Go's types, and with no
// value from it, which may be a secret.
func plainly(err error) error {
	var wrong *yaml.TypeError
	if !errors.As(err, &wrong) {
		text := err.Error()
		if strings.Contains(text, "anchor '") {
			return errors.New("a value starts with * or &, which YAML reads as something else: put it in quotes")
		}
		return errors.New(quoted.ReplaceAllString(mapKey.ReplaceAllString(text, "a name isn't text"), "a value"))
	}
	said := make([]string, len(wrong.Errors))
	for i, e := range wrong.Errors {
		line := line.FindString(e)
		switch {
		case unknownName.MatchString(e):
			said[i] = line + ": there's no setting called " + strings.TrimSpace(unknownName.FindStringSubmatch(e)[1])
		case strings.Contains(e, "cannot unmarshal"):
			said[i] = line + ": it's the wrong shape, such as a value where a list goes"
		default:
			said[i] = quoted.ReplaceAllString(e, "a value")
		}
	}
	return errors.New(strings.Join(said, "; "))
}

// docID is an ID, as docs, projects and products have.
var docID = regexp.MustCompile(`^[a-z0-9]+(?:-[a-z0-9]+)*$`)

// resolve checks f and fills in its values and defaults. Apps are taken in
// order of ID, so the same file always fails, or doesn't, the same way.
func resolve(f file, v values) (Config, error) {
	c := Config{Feedback: Feedback{PerAddress: AddressLimits{Burst: defaultBurst, PerMinute: defaultPerMinute, DataPerHour: defaultDataPerHour}}}
	for i, raw := range f.TrustedProxies {
		at := fmt.Sprintf("trusted-proxies, item %d", i+1)
		text, err := v.fill(at, raw)
		if err != nil {
			return c, err
		}
		proxy, err := addresses(text)
		if err != nil {
			return c, fmt.Errorf("%s: it isn't an address, or a range of them such as 10.0.0.0/8", at)
		}
		c.TrustedProxies = append(c.TrustedProxies, proxy)
	}

	const perAddress = "feedback.limits.per-address."
	limits, set := f.Feedback.Limits.PerAddress, &c.Feedback.PerAddress
	if err := errors.Join(
		v.pieces(perAddress+"burst", limits.Burst, &set.Burst),
		v.pieces(perAddress+"per-minute", limits.PerMinute, &set.PerMinute),
		v.size(perAddress+"data-per-hour", limits.DataPerHour, &set.DataPerHour),
	); err != nil {
		return c, err
	}

	c.Flags = map[string]string{}
	if err := errors.Join(
		v.toggle("feature.feedback.enabled", f.Feature.Feedback.Enabled, c.Flags),
		v.toggle("feature.updates.enabled", f.Feature.Updates.Enabled, c.Flags),
		v.toggle("feature.assistants.enabled", f.Feature.Assistants.Enabled, c.Flags),
		v.setting("storage.provider", f.Storage.Provider, c.Flags),
		v.setting("storage.local-dir", f.Storage.LocalDir, c.Flags),
		v.setting("cache.provider", f.Cache.Provider, c.Flags),
		v.count("cache.memory-max-states", f.Cache.MemoryMaxStates, c.Flags),
		v.setting("s3.endpoint", f.S3.Endpoint, c.Flags),
		v.setting("s3.region", f.S3.Region, c.Flags),
		v.setting("s3.bucket", f.S3.Bucket, c.Flags),
		v.setting("s3.access-key-id", f.S3.AccessKeyID, c.Flags),
		v.setting("s3.secret-access-key", f.S3.SecretAccessKey, c.Flags),
		v.toggle("s3.use-path-style", f.S3.UsePathStyle, c.Flags),
	); err != nil {
		return c, err
	}

	usedBy := map[string]string{}
	for _, id := range slices.Sorted(maps.Keys(f.Feedback.Apps)) {
		at, raw := "feedback.apps."+id, f.Feedback.Apps[id]
		if !docID.MatchString(id) {
			return c, fmt.Errorf("%s: an app's ID is lowercase, with hyphens", at)
		}
		app := App{ID: id}
		var err error
		if app.Project.Project, err = v.fill(at+".project", raw.Project); err != nil {
			return c, err
		}
		if app.Project.Product, err = v.fill(at+".product", raw.Product); err != nil {
			return c, err
		}
		// A project in no product is a product of its own.
		if app.Project.Product == "" {
			app.Project.Product = app.Project.Project
		}
		if !docID.MatchString(app.Project.Project) {
			return c, fmt.Errorf("%s.project: it needs its project's ID, as in its docqet.yaml", at)
		}
		if !docID.MatchString(app.Project.Product) {
			return c, fmt.Errorf("%s.product: it isn't a product's ID, as in its docqet.yaml", at)
		}

		for i, rawSite := range raw.Sites {
			place := fmt.Sprintf("%s.sites, item %d", at, i+1)
			text, err := v.fill(place, rawSite)
			if err != nil {
				return c, err
			}
			site, ok := origin(text)
			if !ok {
				return c, fmt.Errorf("%s: it isn't a site's scheme and host alone, such as https://desk.example.com", place)
			}
			app.Sites = append(app.Sites, site)
		}
		if len(app.Sites) == 0 {
			return c, fmt.Errorf("%s.sites: it needs at least one", at)
		}

		for i, rawKey := range raw.Keys {
			key, err := v.fill(fmt.Sprintf("%s.keys, item %d", at, i+1), rawKey)
			if err != nil {
				return c, err
			}
			// One left empty is a key that isn't there now, such as an old one
			// once the app has moved to the new one.
			if key == "" || slices.Contains(app.Keys, key) {
				continue
			}
			if other, ok := usedBy[key]; ok {
				return c, fmt.Errorf("%s.keys, item %d: it's a key feedback.apps.%s has too", at, i+1, other)
			}
			usedBy[key] = id
			app.Keys = append(app.Keys, key)
		}
		if len(app.Keys) == 0 {
			return c, fmt.Errorf("%s.keys: it needs at least one that isn't empty", at)
		}

		if raw.Allow == nil {
			app.SendsFeedback, app.ShowsUpdates = true, true
		} else if len(raw.Allow) == 0 {
			return c, fmt.Errorf("%s.allow: it needs feedback, updates or both: leave it out for both", at)
		}
		for i, rawAllowed := range raw.Allow {
			place := fmt.Sprintf("%s.allow, item %d", at, i+1)
			allowed, err := v.fill(place, rawAllowed)
			if err != nil {
				return c, err
			}
			switch allowed {
			case "feedback":
				app.SendsFeedback = true
			case "updates":
				app.ShowsUpdates = true
			default:
				return c, fmt.Errorf("%s: it isn't feedback or updates", place)
			}
		}

		for i, rawCollected := range raw.Collect {
			place := fmt.Sprintf("%s.collect, item %d", at, i+1)
			collected, err := v.fill(place, rawCollected)
			if err != nil {
				return c, err
			}
			switch collected {
			case "email":
				app.KeepsEmails = true
			case "error-details":
				app.KeepsErrorDetails = true
			default:
				return c, fmt.Errorf("%s: it isn't email or error-details", place)
			}
		}
		c.Feedback.Apps = append(c.Feedback.Apps, app)
	}
	var err error
	c.Webhooks, err = resolveWebhooks(f, v)
	return c, err
}

// resolveWebhooks checks f's webhooks and fills in their values, in order of
// ID, as resolve does its apps. Its errors never say an address, which can be
// a secret as much as a secret is.
func resolveWebhooks(f file, v values) ([]webhooks.Webhook, error) {
	var hooks []webhooks.Webhook
	usedBy := map[string]string{}
	for _, id := range slices.Sorted(maps.Keys(f.Webhooks)) {
		at, raw := "webhooks."+id, f.Webhooks[id]
		if !docID.MatchString(id) {
			return nil, fmt.Errorf("%s: a webhook's ID is lowercase, with hyphens", at)
		}
		hook := webhooks.Webhook{ID: id}
		var err error
		if hook.URL, err = v.fill(at+".url", raw.URL); err != nil {
			return nil, err
		}
		if u, err := url.Parse(hook.URL); err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Hostname() == "" {
			return nil, fmt.Errorf("%s.url: it needs an http or https address", at)
		}

		hook.Format = webhooks.FormatStandard
		if raw.Format != nil {
			if hook.Format, err = v.fill(at+".format", *raw.Format); err != nil {
				return nil, err
			}
			if !slices.Contains(webhooks.Formats, hook.Format) {
				return nil, fmt.Errorf("%s.format: it isn't a format there is: %s", at, strings.Join(webhooks.Formats, ", "))
			}
		}
		if raw.Images && hook.Format != webhooks.FormatDiscord {
			return nil, fmt.Errorf("%s.images: only %s can show any", at, webhooks.FormatDiscord)
		}
		hook.Images = raw.Images
		signed := hook.Format == webhooks.FormatStandard
		if !signed && len(raw.Secrets) > 0 {
			return nil, fmt.Errorf("%s.secrets: %s checks no signature, so it can't have any", at, hook.Format)
		}

		for i, rawSecret := range raw.Secrets {
			place := fmt.Sprintf("%s.secrets, item %d", at, i+1)
			secret, err := v.fill(place, rawSecret)
			if err != nil {
				return nil, err
			}
			// One left empty isn't there now, as with an app's keys.
			if secret == "" || slices.Contains(hook.Secrets, secret) {
				continue
			}
			if !isWebhookSecret(secret) {
				return nil, fmt.Errorf("%s: it isn't whsec_ followed by %d to %d random bytes in base64", place, minSecretBytes, maxSecretBytes)
			}
			if other, ok := usedBy[secret]; ok {
				return nil, fmt.Errorf("%s: it's a secret webhooks.%s has too", place, other)
			}
			usedBy[secret] = id
			hook.Secrets = append(hook.Secrets, secret)
		}
		if signed && len(hook.Secrets) == 0 {
			return nil, fmt.Errorf("%s.secrets: it needs at least one that isn't empty", at)
		}

		for i, rawEvent := range raw.Events {
			place := fmt.Sprintf("%s.events, item %d", at, i+1)
			event, err := v.fill(place, rawEvent)
			if err != nil {
				return nil, err
			}
			if !slices.Contains(webhooks.EventTypes, event) {
				return nil, fmt.Errorf("%s: it isn't an event there is: %s", place, strings.Join(webhooks.EventTypes, ", "))
			}
			hook.Events = append(hook.Events, event)
		}
		if len(hook.Events) == 0 {
			return nil, fmt.Errorf("%s.events: it needs at least one: %s", at, strings.Join(webhooks.EventTypes, ", "))
		}
		if hook.Products, err = resolveProducts(at+".products", raw.Products, v); err != nil {
			return nil, err
		}
		hooks = append(hooks, hook)
	}
	return hooks, nil
}

// resolveProducts is the products a webhook is told about, which the file has
// at at, or none when it's left out. One that's there but empty is refused: it
// would otherwise tell of every product, when the file seems to say none.
func resolveProducts(at string, raw yaml.Node, v values) ([]string, error) {
	if raw.IsZero() {
		return nil, nil
	}
	var listed []string
	if err := raw.Decode(&listed); err != nil {
		return nil, fmt.Errorf("%s: it's a list of products' IDs", at)
	}
	if len(listed) == 0 {
		return nil, fmt.Errorf("%s: it's empty: name at least one, or leave it out for every product", at)
	}
	var products []string
	for i, rawProduct := range listed {
		place := fmt.Sprintf("%s, item %d", at, i+1)
		product, err := v.fill(place, rawProduct)
		if err != nil {
			return nil, err
		}
		if !docID.MatchString(product) {
			return nil, fmt.Errorf("%s: a product's ID is lowercase, with hyphens", place)
		}
		products = append(products, product)
	}
	return products, nil
}

// How long a webhook's secret is, as Standard Webhooks has it.
const (
	minSecretBytes = 24
	maxSecretBytes = 64
)

// isWebhookSecret is whether text is a secret as Standard Webhooks writes one.
func isWebhookSecret(text string) bool {
	encoded, ok := strings.CutPrefix(text, "whsec_")
	key, err := base64.StdEncoding.DecodeString(encoded)
	return ok && err == nil && len(key) >= minSecretBytes && len(key) <= maxSecretBytes
}

// addresses is an address, or a range of them, as a range.
func addresses(text string) (netip.Prefix, error) {
	if a, err := netip.ParseAddr(text); err == nil {
		a = a.Unmap().WithZone("")
		return netip.PrefixFrom(a, a.BitLen()), nil
	}
	p, err := netip.ParsePrefix(text)
	return p.Masked(), err
}

// origin is a site as a browser names it in a request from it: lowercase, and
// without the port its scheme already means.
func origin(text string) (string, bool) {
	u, err := url.Parse(strings.ToLower(text))
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Hostname() == "" ||
		u.User != nil || strings.Trim(u.Path, "/") != "" || u.RawQuery != "" || u.Fragment != "" {
		return "", false
	}
	host := u.Host
	if port := u.Port(); port == "" || (u.Scheme == "https" && port == "443") || (u.Scheme == "http" && port == "80") {
		host = strings.TrimSuffix(host, ":"+port)
	}
	return u.Scheme + "://" + host, true
}

// values fills in what the file's values name from the environment.
type values struct {
	lookup func(string) (string, bool)
}

// reference is a $ and what follows it: an escaped one, a variable, with or
// without a default, or neither, which is a mistake.
var reference = regexp.MustCompile(`\$(?:\$|\{([A-Za-z_][A-Za-z0-9_]*)(:-([^}]*))?\})?`)

// fill is text with each ${NAME} and ${NAME:-default} in it filled in, and $$
// made a $. What a variable holds is used as it is, never read for more. The
// error names the variable, and at, where text is in the file.
// docqet:implements rule:variables-only-fill-in-values
func (v values) fill(at, text string) (string, error) {
	var wrong error
	filled := reference.ReplaceAllStringFunc(text, func(found string) string {
		if found == "$$" {
			return "$"
		}
		parts := reference.FindStringSubmatch(found)
		name, hasDefault := parts[1], parts[2] != ""
		if name == "" {
			wrong = fmt.Errorf("%s: a $ there isn't ${NAME} or ${NAME:-default}: write $$ for a plain one", at)
			return ""
		}
		value, ok := v.lookup(name)
		switch {
		case hasDefault && value == "":
			return parts[3]
		case !ok:
			wrong = fmt.Errorf("%s: the environment variable %s isn't set, and has no default there", at, name)
		}
		return value
	})
	return filled, wrong
}

// count is setting, for one that's a whole number. It's checked here, since a
// flag or variable that wins over it would otherwise hide a mistake in it.
func (v values) count(at string, raw *string, flags map[string]string) error {
	if err := v.setting(at, raw, flags); err != nil {
		return err
	}
	if text, ok := flags[strings.ReplaceAll(at, ".", "-")]; ok {
		if _, err := strconv.Atoi(text); err != nil {
			return fmt.Errorf("%s: it isn't a whole number", at)
		}
	}
	return nil
}

// setting puts what raw says in flags, under the name of the flag for the
// setting at at: feature.updates.enabled is --feature-updates-enabled. One left empty is as
// if it weren't there.
func (v values) setting(at string, raw *string, flags map[string]string) error {
	if raw == nil {
		return nil
	}
	text, err := v.fill(at, *raw)
	if err != nil || text == "" {
		return err
	}
	flags[strings.ReplaceAll(at, ".", "-")] = text
	return nil
}

// toggle is setting, for one that's true or false.
func (v values) toggle(at string, raw *string, flags map[string]string) error {
	if err := v.setting(at, raw, flags); err != nil {
		return err
	}
	if text, ok := flags[strings.ReplaceAll(at, ".", "-")]; ok && text != "true" && text != "false" {
		return fmt.Errorf("%s: it isn't true or false", at)
	}
	return nil
}

// pieces sets to to how many pieces raw says, when the file gives it.
func (v values) pieces(at string, raw *string, to *int) error {
	if raw == nil {
		return nil
	}
	text, err := v.fill(at, *raw)
	if err != nil {
		return err
	}
	n, err := strconv.Atoi(text)
	if err != nil || n < 1 || n > maxPieces {
		return fmt.Errorf("%s: it isn't a whole number from 1 to %d", at, maxPieces)
	}
	*to = n
	return nil
}

var sizePattern = regexp.MustCompile(`^([1-9][0-9]{0,5})(KB|MB|GB)$`)

// size sets to to how many bytes raw says, when the file gives it.
func (v values) size(at string, raw *string, to *int64) error {
	if raw == nil {
		return nil
	}
	text, err := v.fill(at, *raw)
	if err != nil {
		return err
	}
	parts := sizePattern.FindStringSubmatch(text)
	if parts == nil {
		return fmt.Errorf("%s: it isn't an amount, such as 500MB or 1GB", at)
	}
	n, err := strconv.ParseInt(parts[1], 10, 64)
	if err != nil {
		return err
	}
	*to = n << map[string]int{"KB": 10, "MB": 20, "GB": 30}[parts[2]]
	return nil
}
