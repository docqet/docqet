package http

import (
	"bytes"
	"embed"
	"html/template"
	"net/http"
	"net/url"
	"strings"
)

// logos are the identity providers' logos the sign-in page shows, and the key
// it shows for any other. logos/README.md says where each came from.
//
//go:embed logos/*.svg
var logos embed.FS

// provider is how the sign-in page names the team's identity provider.
type provider struct {
	Name string
	// Logo is one of logos, embedded in the binary, so it's trusted markup.
	Logo template.HTML
}

// knownProviders are the identity providers the sign-in page knows by name,
// each recognized by its issuer URL. Those on hosts of their own come first,
// then those a team runs on its own domain, known by their path.
var knownProviders = []struct {
	name, logo string
	is         func(host, path string) bool
}{
	{"Google", "google", on("accounts.google.com")},
	{"Microsoft", "microsoft", on("login.microsoftonline.com", "login.microsoftonline.us", "login.microsoft.com", "sts.windows.net", "ciamlogin.com", "b2clogin.com")},
	{"Okta", "okta", on("okta.com", "oktapreview.com", "okta-emea.com", "okta-gov.com")},
	{"Auth0", "auth0", on("auth0.com")},
	{"GitLab", "gitlab", on("gitlab.com")},
	{"FusionAuth", "fusionauth", on("fusionauth.io")},
	{"Amazon Cognito", "cognito", func(host, _ string) bool {
		return strings.HasPrefix(host, "cognito-idp.") && strings.HasSuffix(host, ".amazonaws.com")
	}},
	{"OneLogin", "key", on("onelogin.com")},
	{"PingOne", "key", func(host, _ string) bool { return strings.HasPrefix(host, "auth.pingone.") }},
	{"JumpCloud", "jumpcloud", on("id.jumpcloud.com")},
	{"ZITADEL", "zitadel", on("zitadel.cloud")},
	{"Keycloak", "keycloak", func(_, path string) bool { return strings.Contains(path, "/realms/") }},
	{"authentik", "authentik", func(_, path string) bool { return strings.Contains(path, "/application/o/") }},
}

// on matches a host that's one of domains, or under one.
func on(domains ...string) func(host, path string) bool {
	return func(host, _ string) bool {
		for _, d := range domains {
			if host == d || strings.HasSuffix(host, "."+d) {
				return true
			}
		}
		return false
	}
}

// providerFor names the provider an issuer URL belongs to, with its logo. One
// it doesn't know, such as one on a custom domain, is named by its host, with
// a key.
func providerFor(issuer string) provider {
	var host, path string
	if u, err := url.Parse(issuer); err == nil {
		host, path = strings.ToLower(u.Hostname()), u.Path
	}
	for _, p := range knownProviders {
		if p.is(host, path) {
			return provider{Name: p.name, Logo: logo(p.logo)}
		}
	}
	if host == "" {
		host = "your identity provider"
	}
	return provider{Name: host, Logo: logo("key")}
}

func logo(name string) template.HTML {
	data, err := logos.ReadFile("logos/" + name + ".svg")
	if err != nil {
		panic(err) // every name above has its file, which TestProviderFor checks
	}
	return template.HTML(data) // #nosec G203 -- embedded in the binary, never input
}

// signInView is what the sign-in page shows.
type signInView struct {
	Provider provider
	// Return is the local path signing in comes back to.
	Return string
	// SignedOut says the person has just signed out.
	SignedOut bool
}

// pageStyle and pageBrand are what Docqet's own pages, behind no sign-in, look
// like. Their styles follow the UI's theme, light or dark as the system is.
const (
	pageStyle = `<style>
:root{--bg:#f6f5fb;--paper:#fff;--text:#16121f;--muted:#615a74;--line:rgb(22 18 31/.1);--accent:#7c3aed;--soft:rgb(124 58 237/.08)}
@media (prefers-color-scheme:dark){:root{--bg:#0b0a10;--paper:#14111b;--text:#f4f1fa;--muted:#aaa2bd;--line:rgb(244 241 250/.1);--accent:#a78bfa;--soft:rgb(167 139 250/.1)}}
*{box-sizing:border-box}
html,body{height:100%;margin:0}
body{display:grid;place-items:center;padding:24px;background:var(--bg);color:var(--text);font:15px/1.5 "Geist Variable",ui-sans-serif,system-ui,sans-serif}
main{width:100%;max-width:380px;display:flex;flex-direction:column;gap:20px;padding:36px 32px;background:var(--paper);border:1px solid var(--line);border-radius:16px}
.brand{display:flex;align-items:center;gap:9px;font-size:19px;font-weight:650;letter-spacing:-.03em}
.brand svg{width:28px;height:28px}
h1{margin:4px 0 0;font-size:22px;font-weight:650;letter-spacing:-.02em}
.notice{margin:0;padding:12px 14px;border-radius:10px;background:var(--soft);font-size:14px}
.provider{display:flex;align-items:center;justify-content:center;gap:10px;min-height:44px;padding:10px 16px;border:1px solid #dadce0;border-radius:10px;background:#fff;color:#1f1f1f;font-weight:550;text-decoration:none}
.provider:hover{background:#f4f4f6}
.provider:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.provider svg{flex:none;width:20px;height:20px}
.provider span{overflow-wrap:anywhere}
.allows{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px;font-size:14px}
.muted{margin:0;color:var(--muted);font-size:13px}
.name{overflow-wrap:anywhere}
form{display:contents}
.choices{margin:0;padding:0;border:0;display:flex;flex-direction:column;gap:8px}
.choices legend{padding:0;margin-bottom:8px;font-size:14px;font-weight:550}
.choices label{display:flex;align-items:flex-start;gap:10px;padding:10px 12px;border:1px solid var(--line);border-radius:10px;font-size:14px;cursor:pointer}
.choices input{margin:3px 0 0;accent-color:var(--accent)}
.choices small{display:block;color:var(--muted);font-size:13px}
button.provider{width:100%;font:inherit;font-weight:550;cursor:pointer}
</style>`
	pageBrand = `<div class="brand"><svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><defs><linearGradient id="docqet-tile" x1="4" y1="2" x2="28" y2="30" gradientUnits="userSpaceOnUse"><stop stop-color="#a78bfa"/><stop offset=".55" stop-color="#7c3aed"/><stop offset="1" stop-color="#5b21b6"/></linearGradient></defs><rect x="1" y="1" width="30" height="30" rx="9" fill="url(#docqet-tile)"/><rect x="1.5" y="1.5" width="29" height="29" rx="8.5" stroke="#fff" stroke-opacity=".2"/><path d="M12 7H15.5C21.3 7 25 10.9 25 16.2C25 21.5 21.3 25.5 15.5 25.5H9A1.5 1.5 0 0 1 7.5 24V11.5Z" fill="#fff"/><path d="M12 7V11.5H7.5Z" fill="#cab9fc"/><rect x="10.7" y="13.55" width="10.77" height="2.4" rx="1.2" fill="#ae85f4"/><rect x="10.7" y="18.15" width="10.14" height="2.4" rx="1.2" fill="#eae0fc"/><rect x="10.7" y="18.15" width="5.07" height="2.4" rx="1.2" fill="#ae85f4"/></svg>docqet</div>`
)

// signInPage is the page a browser signs in from: Docqet's own, needing
// nothing behind sign-in, with one button for the team's provider.
var signInPage = template.Must(template.New("sign-in").Parse(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>Sign in · Docqet</title>
` + pageStyle + `
</head>
<body>
<main>
` + pageBrand + `
<h1>Sign in</h1>
{{if .SignedOut}}<p class="notice" role="status">You're signed out of Docqet in this browser. {{.Provider.Name}} still has you signed in: on a shared computer, sign out there too.</p>
{{end}}<a class="provider" href="/auth/login?return={{.Return}}">{{.Provider.Logo}}<span>Sign in with {{.Provider.Name}}</span></a>
</main>
</body>
</html>
`))

// allowView is what the page asking someone to allow a token shows.
type allowView struct {
	Provider provider
	Request  cliRequest
}

// allowPage asks someone to allow the command line a token, saying what it's
// called and what it could do, before they sign in.
var allowPage = template.Must(template.New("allow").Parse(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>{{if eq .Request.Access "all"}}Sign in{{else}}Let a tool in{{end}} · Docqet</title>
` + pageStyle + `
</head>
<body>
<main>
` + pageBrand + `
{{if eq .Request.Access "all"}}<h1>Sign in to the command line</h1>
<p class="notice"><strong class="name">{{.Request.Name}}</strong> will be signed in as you.</p>
<ul class="allows"><li>It can do everything you can on this server</li><li>It lasts {{.Request.Days}} day{{if ne .Request.Days 1}}s{{end}}, or until you sign it out</li></ul>
{{else}}<h1>Let a tool act for you?</h1>
<p class="notice"><strong class="name">{{.Request.Name}}</strong> is asking to act for you.</p>
<ul class="allows"><li>It can read everything on this server</li>{{if eq .Request.Access "change"}}<li>It can change feedback and updates, and publish updates to users</li>{{else}}<li>It can't change anything</li>{{end}}<li>It lasts {{.Request.Days}} day{{if ne .Request.Days 1}}s{{end}}, or until you cut it off</li></ul>
{{end}}<form method="post" action="/auth/cli">
<input type="hidden" name="port" value="{{.Request.Port}}">
<input type="hidden" name="state" value="{{.Request.State}}">
<input type="hidden" name="code_challenge" value="{{.Request.Challenge}}">
<input type="hidden" name="name" value="{{.Request.Name}}">
<input type="hidden" name="access" value="{{.Request.Access}}">
<input type="hidden" name="days" value="{{.Request.Days}}">
<button class="provider" type="submit">{{.Provider.Logo}}<span>Allow, with {{.Provider.Name}}</span></button>
</form>
<p class="muted">Didn't just start this from a terminal? Close this page, and nothing is allowed.</p>
</main>
</body>
</html>
`))

// assistantView is what the page asking someone to let an assistant in shows.
type assistantView struct {
	Provider provider
	Request  assistantRequest
	// Resource is the MCP endpoint's address.
	Resource string
	Days     int
}

// assistantPage asks someone whether to let an assistant act for them, and
// whether only to look, before they sign in. It says where their sign-in goes,
// and that what's read goes to the company behind the assistant.
var assistantPage = template.Must(template.New("assistant").Parse(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>Connect {{.Request.Name}} · Docqet</title>
` + pageStyle + `
</head>
<body>
<main>
` + pageBrand + `
<h1>Connect <span class="name">{{.Request.Name}}</span>?</h1>
<p class="notice"><strong class="name">{{.Request.Name}}</strong>, from {{.Request.ClientSite}}, is asking to act for you.{{if .Request.OnThisComputer}} It says it's a program on this computer. Go on only if you just started connecting it.{{else}} You'll go back to <strong>{{.Request.RedirectHost}}</strong>.{{end}}</p>
<form method="post" action="/auth/authorize">
<fieldset class="choices"><legend>What it can do</legend>
<label><input type="radio" name="access" value="look" checked><span>Look<small>Read everything on this server</small></span></label>
<label><input type="radio" name="access" value="change"><span>Look and change<small>Also change feedback and updates, and publish updates to users</small></span></label>
</fieldset>
<ul class="allows"><li>What it reads goes to the company behind it</li><li>It lasts {{.Days}} days, or until you cut it off</li></ul>
<input type="hidden" name="response_type" value="code">
<input type="hidden" name="client_id" value="{{.Request.Client}}">
<input type="hidden" name="redirect_uri" value="{{.Request.Redirect}}">
<input type="hidden" name="state" value="{{.Request.State}}">
<input type="hidden" name="code_challenge" value="{{.Request.Challenge}}">
<input type="hidden" name="code_challenge_method" value="S256">
<input type="hidden" name="resource" value="{{.Resource}}">
<button class="provider" type="submit">{{.Provider.Logo}}<span>Allow, with {{.Provider.Name}}</span></button>
</form>
<p class="muted">Didn't just start this from {{.Request.Name}}? Close this page, and nothing is allowed.</p>
</main>
</body>
</html>
`))

// SignIn is where a browser without a sign-in is sent. One that has signed in
// here, and still holds the cookie, though its token has run out, is renewed
// without asking, which the provider, still signed in, usually does without a
// prompt. Anyone else, such as someone who's never signed in or has signed
// out, gets the sign-in page, so going to the provider is their choice.
// docqet:implements capability:sign-in
func (h *AuthHandler) SignIn(w http.ResponseWriter, r *http.Request) {
	ret := localPath(r.URL.Query().Get("return"))
	if c, err := r.Cookie(idCookie); err == nil && c.Value != "" {
		http.Redirect(w, r, "/auth/login?return="+url.QueryEscape(ret), http.StatusSeeOther)
		return
	}
	h.writePage(w, signInPage, signInView{Provider: h.provider, Return: ret})
}

// writePage answers with one of Docqet's own pages. Nothing on it loads from
// anywhere, and it can't be framed, so another site can't dress it up.
func (h *AuthHandler) writePage(w http.ResponseWriter, page *template.Template, v any) {
	var b bytes.Buffer
	if err := page.Execute(&b, v); err != nil {
		h.logger.Error("rendering a page", "page", page.Name(), "error", err)
		writeText(w, http.StatusInternalServerError, "The page didn't render.")
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Cache-Control", "no-store")
	_, _ = w.Write(b.Bytes())
}
