package commands

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"log/slog"
	"maps"
	"net"
	"net/http"
	"net/url"
	"os"
	"slices"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/urfave/cli/v3"

	"github.com/docqet/docqet/api/internal/auth"
	"github.com/docqet/docqet/api/internal/cache"
	"github.com/docqet/docqet/api/internal/config"
	"github.com/docqet/docqet/api/internal/database"
	"github.com/docqet/docqet/api/internal/guide"
	httphandlers "github.com/docqet/docqet/api/internal/handlers/http"
	mcphandlers "github.com/docqet/docqet/api/internal/handlers/mcp"
	"github.com/docqet/docqet/api/internal/logs"
	"github.com/docqet/docqet/api/internal/repositories"
	"github.com/docqet/docqet/api/internal/repositories/postgres"
	"github.com/docqet/docqet/api/internal/repositories/sqlite"
	"github.com/docqet/docqet/api/internal/services"
	"github.com/docqet/docqet/api/internal/state"
	"github.com/docqet/docqet/api/internal/storage"
	"github.com/docqet/docqet/api/internal/webhooks"
)

// shutdownTimeout bounds how long in-flight requests have to finish once
// shutdown starts, before the server stops waiting.
const shutdownTimeout = 10 * time.Second

// webhooksTimeout bounds how long events still waiting to be sent have, once
// requests are done, before they're given up on.
const webhooksTimeout = 5 * time.Second

// ServeCommand runs the Docqet server: it takes each project's states from
// `docqet apply`, keeps them in its database and hands them back, and serves the
// API's docs, a readiness probe and the UI, over each project's latest
// applied state.
func ServeCommand() *cli.Command {
	return &cli.Command{
		Name:     "serve",
		Category: serving,
		Usage:    "Run the Docqet server",
		Flags: append([]cli.Flag{
			&cli.StringFlag{
				Name:    "config",
				Usage:   "the server's configuration `FILE`, such as /etc/docqet/config.yaml. Unset, there's none, and no app is let in to send feedback or show updates",
				Sources: cli.EnvVars("CONFIG_FILE"),
			},
			&cli.StringFlag{
				Name:    "port",
				Usage:   "the `PORT` to listen on",
				Value:   "8080",
				Sources: cli.EnvVars("PORT"),
			},
			&cli.StringFlag{
				Name:    "log-level",
				Usage:   "the lowest `LEVEL` logged: debug, info, warn or error",
				Value:   "info",
				Sources: cli.EnvVars("LOG_LEVEL"),
			},
			&cli.StringFlag{
				Name:    "log-format",
				Usage:   "json, for log pipelines, or text, for reading",
				Value:   "json",
				Sources: cli.EnvVars("LOG_FORMAT"),
			},
			&cli.BoolFlag{
				Name:    "migrate",
				Usage:   "bring the database up to date before serving, rather than refusing to start on one that's behind: for local runs",
				Sources: cli.EnvVars("MIGRATE"),
			},
			&cli.BoolFlag{
				Name:    "feature-feedback-enabled",
				Usage:   "take feedback from the apps the configuration file lets in, and show it in the UI",
				Sources: cli.EnvVars("FEATURE_FEEDBACK_ENABLED"),
			},
			&cli.BoolFlag{
				Name:    "feature-updates-enabled",
				Usage:   "keep updates, what an app's users are told has changed, for the team to write and the apps the configuration file lets in to show. A prototype: try it with made-up data",
				Sources: cli.EnvVars("FEATURE_UPDATES_ENABLED"),
			},
			&cli.BoolFlag{
				Name:    "feature-assistants-enabled",
				Usage:   "let people connect an AI assistant, Claude or ChatGPT, to act for them at /mcp. What it reads goes to the company behind it. Needs sign-in, so the issuer too",
				Sources: cli.EnvVars("FEATURE_ASSISTANTS_ENABLED"),
			},
		}, slices.Concat(storageFlags(), databaseFlags(), cacheFlags(), oidcFlags())...),
		Action: func(ctx context.Context, cmd *cli.Command) error {
			logger, err := logs.New(os.Stderr, cmd.String("log-level"), cmd.String("log-format"))
			if err != nil {
				return err
			}
			settings, err := config.Load(cmd.String("config"), os.LookupEnv)
			if err != nil {
				return err
			}
			if err := setFromFile(cmd, settings.Flags); err != nil {
				return err
			}
			feedback, updates := cmd.Bool("feature-feedback-enabled"), cmd.Bool("feature-updates-enabled")
			apps := make([]string, len(settings.Feedback.Apps))
			for i, app := range settings.Feedback.Apps {
				apps[i] = app.ID
			}
			if feedback {
				logger.InfoContext(ctx, "feedback is on", "apps", apps)
			}
			if updates {
				logger.WarnContext(ctx, "updates is on: it's a prototype, so use only made-up data", "apps", apps)
			}
			switch on := feedback || updates; {
			case on && len(apps) == 0:
				logger.WarnContext(ctx, "no app can send feedback or show updates: let one in under feedback.apps in the configuration file, which --config names")
			case !on && len(apps) > 0:
				logger.WarnContext(ctx, "the configuration file lets apps in, but feedback and updates are off: turn them on with FEATURE_FEEDBACK_ENABLED and FEATURE_UPDATES_ENABLED")
			}
			objects, err := objectStorage(cmd, feedback || updates)
			if err != nil {
				return err
			}
			if objects != nil {
				logger.InfoContext(ctx, "keeping uploaded files", "storage_provider", objects.Name())
			}
			states, err := stateCache(cmd)
			if err != nil {
				return err
			}
			authn, err := authenticator(ctx, cmd, logger)
			if err != nil {
				return err
			}
			if err := settings.Feedback.CheckCollected(authn != nil); err != nil {
				return err
			}
			assistants := cmd.Bool("feature-assistants-enabled")
			if assistants {
				// An assistant acts for someone, so there has to be a someone.
				if authn == nil {
					return errors.New("FEATURE_ASSISTANTS_ENABLED needs sign-in, so an assistant acts only for someone who's let in: set OIDC_ISSUER too")
				}
				logger.InfoContext(ctx, "people can connect AI assistants, and what one reads goes to the company behind it", "url", authn.PublicURL()+httphandlers.AssistantsPath)
			}
			c := databaseConfig(cmd)
			logger.InfoContext(ctx, "starting docqet server", "version", cmd.Root().Version, "database_provider", c.Provider, "database", c.Name(), "cache_provider", states.Name())
			if c.Provider == database.SQLite && c.URL != "" {
				logger.WarnContext(ctx, "DATABASE_URL is set but not used, since the database provider is sqlite: set DATABASE_PROVIDER to turso or postgres to use it")
			}

			if objects != nil && objects.Name() == storage.ProviderLocal && c.Provider != database.SQLite {
				logger.WarnContext(ctx, "uploaded files are kept on this server's own disk, though its database isn't: set STORAGE_PROVIDER to s3 unless there's one server and its disk is kept", "dir", cmd.String("storage-local-dir"))
			}

			db, err := database.Open(ctx, c)
			if err != nil {
				return err
			}
			defer func() { _ = db.Close() }()
			// Migrations are a step of their own unless --migrate asks for
			// them here, for a local run. Otherwise a database behind this
			// version refuses to serve.
			if cmd.Bool("migrate") {
				applied, version, err := database.Migrate(ctx, db, c.Provider)
				if err != nil {
					return err
				}
				logger.InfoContext(ctx, "migrated database", "applied", applied, "version", version)
			} else if err := database.CheckMigrated(ctx, db, c.Provider); err != nil {
				return err
			}

			hooks, err := webhookSender(ctx, logger, cmd.String("public-url"), objects, settings.Webhooks, feedback)
			if err != nil {
				return err
			}
			defer func() {
				stopping, cancel := context.WithTimeout(context.WithoutCancel(ctx), webhooksTimeout)
				defer cancel()
				hooks.Close(stopping)
			}()

			handler, err := router(logger, cmd.Root().Version, db, c.Provider, states, objects, authn, hooks, settings, features{feedback: feedback, updates: updates, assistants: assistants})
			if err != nil {
				return err
			}
			return run(ctx, logger, net.JoinHostPort("", cmd.String("port")), handler)
		},
	}
}

// setFromFile sets each flag that file, the configuration file, gives a value
// for and that neither the command line nor its variable does.
// docqet:implements rule:flags-win-over-the-file
func setFromFile(cmd *cli.Command, file map[string]string) error {
	for _, name := range slices.Sorted(maps.Keys(file)) {
		if cmd.IsSet(name) {
			continue
		}
		if err := cmd.Set(name, file[name]); err != nil {
			return fmt.Errorf("configuration file: %s can't be set", name)
		}
	}
	return nil
}

// webhookSender starts sending events to hooks, or is nil with none. It warns
// about what would stop someone getting what they expect.
func webhookSender(ctx context.Context, logger *slog.Logger, publicURL string, objects storage.Provider, hooks []webhooks.Webhook, feedback bool) (*webhooks.Sender, error) {
	if len(hooks) == 0 {
		return nil, nil
	}
	ids := make([]string, len(hooks))
	for i, h := range hooks {
		ids[i] = h.ID
		// A product may not be applied yet, so one that's mistyped can only be
		// seen here.
		if len(h.Products) > 0 {
			logger.InfoContext(ctx, "a webhook is told only about some products", "webhook", h.ID, "products", h.Products)
		}
		if strings.HasPrefix(strings.ToLower(h.URL), "http:") {
			logger.WarnContext(ctx, "a webhook's address isn't https, so what's sent to it can be read on the way: use one only on a network of your own", "webhook", h.ID)
		}
	}
	logger.InfoContext(ctx, "webhooks are on, and what's sent leaves this server", "webhooks", ids)
	if !feedback {
		logger.WarnContext(ctx, "the configuration file has webhooks, but feedback, the only thing they tell of, is off: turn it on with FEATURE_FEEDBACK_ENABLED")
	}
	if publicURL == "" {
		logger.WarnContext(ctx, "webhooks won't link to feedback or the files on it, since the server doesn't know its own address: set PUBLIC_URL")
	} else if u, err := url.Parse(publicURL); err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" {
		return nil, errors.New("PUBLIC_URL isn't an http or https address")
	}
	return webhooks.NewSender(logger, publicURL, objects, hooks)
}

// maxAnswerBytes is how much memory the answers kept about products may take.
// Compressed, all a page reads of a product of 100 projects is under 2 MB, for
// each choice of what's showing.
const maxAnswerBytes = 64 << 20

// features are what's off unless a server turns it on.
type features struct{ feedback, updates, assistants bool }

// router builds the handler `serve` serves: the API under /api/v1, over db,
// the server's database of the database provider names, its docs under /docs,
// and the UI under everything else, which reads only the API. With authn,
// every request but the readiness probe and sign-in needs a token it accepts.
// Without it, the server is open. States already read are kept in states, and
// so, unless that keeps nothing, are the answers worked out from them.
// Uploaded files' bytes are in objects, which only feedback and updates need.
// version is the docqet running, which the
// API reports for the UI to show. With feedback, the apps settings lets in can
// send it, with no token, and the UI shows it. With updates, those apps can
// read what's published, with no token either, and the UI is where it's
// written. With assistants, which needs authn, AI assistants can sign in for
// someone, and reach the API through /mcp. New feedback is told to hooks, which
// is nil with no webhooks.
func router(logger *slog.Logger, version string, db *sql.DB, provider string, states cache.Provider, objects storage.Provider, authn *auth.Authenticator, hooks *webhooks.Sender, settings config.Config, on features) (http.Handler, error) {
	uiHandler, err := httphandlers.NewUIHandler()
	if err != nil {
		return nil, err
	}
	g, err := guide.Load()
	if err != nil {
		return nil, err
	}
	docsHandler, err := httphandlers.NewDocsHandler()
	if err != nil {
		return nil, err
	}

	// The one server's check is always up: once it stops serving, its
	// listener is closed, so nothing can ask.
	health := httphandlers.NewHealthHandler(logger)
	health.AddServer("http", func(context.Context) error { return nil })
	health.AddDependency("database", provider, db.PingContext)
	if p, ok := objects.(interface{ Ping(context.Context) error }); ok {
		health.AddDependency("storage", string(objects.Name()), p.Ping)
	}
	repos := newRepositories(db, provider)
	stateService := services.NewStateService(repos.states, repos.uow, states)
	projects := httphandlers.NewProjectsHandler(logger, stateService)
	products := httphandlers.NewProductsHandler(logger, services.NewReadService(latestStates(stateService)))
	keepAnswers := func(next http.Handler) http.Handler { return next }
	if states.Name() != cache.ProviderNoop {
		keepAnswers = httphandlers.KeepAnswers(logger, stateService.Revision, maxAnswerBytes)
	}
	health.Start()

	var tokens *services.TokenService
	if authn != nil {
		tokens = services.NewTokenService(repos.tokens, authn)
	}
	signIn := httphandlers.NewAuthHandler(logger, authn, tokens)
	// Said first, so it's on every answer, refusals too, but for those that say
	// something else.
	neverKept := httphandlers.CacheControl(httphandlers.NeverKept)
	r := chi.NewRouter()
	r.Use(neverKept, signIn.Middleware)
	signIn.RegisterRoutes(r)
	r.Route("/api/v1", func(api chi.Router) {
		api.Use(httphandlers.Compress)
		// Health stays public so infrastructure probes, such as Compose's
		// healthcheck, reach it without a token.
		health.RegisterRoutes(api)
		httphandlers.NewVersionHandler(version, on.feedback, on.updates).RegisterRoutes(api)
		httphandlers.NewGuideHandler(g).RegisterRoutes(api)
		projects.RegisterRoutes(api)
		// Compressed inside what keeps them, since they're kept that way.
		products.RegisterRoutes(api.With(keepAnswers, httphandlers.Compress))
		if tokens != nil {
			httphandlers.NewTokensHandler(logger, tokens).RegisterRoutes(api.With(signIn.OnlyInPerson))
		}
	})
	docsHandler.RegisterRoutes(r.With(httphandlers.CacheControl(httphandlers.AskedAgain), httphandlers.Compress))
	uiHandler.RegisterRoutes(r.With(httphandlers.Compress))
	if on == (features{}) {
		return r, nil
	}

	// What apps send and read, and how an assistant signs in, is all that's
	// outside sign-in, so it's beside the router that asks for it, not an
	// exception made by its path: the router and an exception could read one
	// path two ways, and let in another route.
	outer := chi.NewRouter()
	outer.Use(neverKept)
	if on.assistants {
		assistants := httphandlers.NewAssistantsHandler(signIn, nil)
		assistants.RegisterRoutes(outer)
		outer.With(assistants.Middleware).Handle(httphandlers.AssistantsPath, mcphandlers.NewHandler(logger, outer, version, on.feedback, on.updates))
	}
	outer.Mount("/", r)
	if !on.feedback && !on.updates {
		return outer, nil
	}
	apps := services.NewFeedbackApps(settings.Feedback)
	objectService := services.NewObjectService(repos.objects, objects, repos.states)
	httphandlers.NewObjectsHandler(logger, objectService).RegisterRoutes(outer.With(signIn.MiddlewareForUI))
	if on.feedback {
		feedbackHandler := httphandlers.NewFeedbackHandler(logger, services.NewFeedbackService(repos.feedback, objectService, repos.states, repos.uow, hooks), apps, settings.TrustedProxies)
		feedbackHandler.RegisterAppRoutes(outer)
		feedbackHandler.RegisterRoutes(outer.With(signIn.MiddlewareForUI, httphandlers.Compress))
	}
	if on.updates {
		updatesHandler := httphandlers.NewUpdatesHandler(logger, services.NewUpdateService(repos.updates, repos.feedback, objectService, repos.states, repos.uow), objectService, apps)
		updatesHandler.RegisterAppRoutes(outer)
		updatesHandler.RegisterRoutes(outer.With(signIn.MiddlewareForUI, httphandlers.Compress))
	}
	return outer, nil
}

// repos are where the server keeps what it's sent, but for files' bytes.
type repos struct {
	states   repositories.StateRepository
	feedback repositories.FeedbackRepository
	updates  repositories.UpdateRepository
	objects  repositories.ObjectRepository
	tokens   repositories.TokenRepository
	uow      repositories.UnitOfWork
}

// newRepositories are the repositories on db, of the database provider names.
// Turso is SQLite over the network, so it has SQLite's.
func newRepositories(db *sql.DB, provider string) repos {
	if provider == database.Postgres {
		return repos{
			states:   postgres.NewStateRepository(db),
			feedback: postgres.NewFeedbackRepository(db),
			objects:  postgres.NewObjectRepository(db),
			updates:  postgres.NewUpdateRepository(db),
			tokens:   postgres.NewTokenRepository(db),
			uow:      postgres.NewUnitOfWork(db),
		}
	}
	return repos{
		states:   sqlite.NewStateRepository(db),
		feedback: sqlite.NewFeedbackRepository(db),
		objects:  sqlite.NewObjectRepository(db),
		updates:  sqlite.NewUpdateRepository(db),
		tokens:   sqlite.NewTokenRepository(db),
		uow:      sqlite.NewUnitOfWork(db),
	}
}

// latestStates is each project's latest applied state.
// docqet:implements capability:view-problems-at-a-glance
func latestStates(states *services.StateService) services.StateSource {
	return func(ctx context.Context) ([]*state.State, error) {
		latest, err := states.ListLatest(ctx)
		if err != nil {
			return nil, err
		}
		shown := make([]*state.State, len(latest))
		for i, a := range latest {
			shown[i] = a.State
		}
		return shown, nil
	}
}

// run serves handler on addr until ctx is done, then drains in-flight
// requests. The port is opened before it logs that it's serving, so a port
// already in use fails at once.
func run(ctx context.Context, logger *slog.Logger, addr string, handler http.Handler) error {
	ln, err := (&net.ListenConfig{}).Listen(ctx, "tcp", addr)
	if err != nil {
		return err
	}
	srv := &http.Server{Handler: handler, ReadHeaderTimeout: 10 * time.Second}

	errc := make(chan error, 1)
	go func() { errc <- srv.Serve(ln) }()
	logger.InfoContext(ctx, "serving", "addr", ln.Addr().String())

	select {
	case err := <-errc:
		return err
	case <-ctx.Done():
		logger.InfoContext(ctx, "shutting down, draining connections", "timeout", shutdownTimeout)
	}

	shutdown, cancel := context.WithTimeout(context.WithoutCancel(ctx), shutdownTimeout)
	defer cancel()
	if err := srv.Shutdown(shutdown); err != nil && !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	logger.InfoContext(ctx, "shutdown complete")
	return nil
}

// oidcFlags are the settings that turn on sign-in through the team's
// identity provider. With none of them set, the server is open.
func oidcFlags() []cli.Flag {
	return []cli.Flag{
		&cli.StringFlag{
			Name:    "oidc-issuer",
			Usage:   "the team's identity provider's issuer `URL`, which turns on sign-in. Unset, the server lets in anyone who can reach it",
			Sources: cli.EnvVars("OIDC_ISSUER"),
		},
		&cli.StringFlag{
			Name:    "oidc-client-id",
			Usage:   "the server's client `ID` at the identity provider, required with the issuer",
			Sources: cli.EnvVars("OIDC_CLIENT_ID"),
		},
		&cli.StringFlag{
			Name:    "oidc-client-secret",
			Usage:   "the server's client `SECRET`, required with the issuer, and never logged",
			Sources: cli.EnvVars("OIDC_CLIENT_SECRET"),
		},
		&cli.StringFlag{
			Name:    "public-url",
			Usage:   "the server's `URL` as people reach it, required with the issuer: the provider redirects to it at /auth/callback. Webhooks link to feedback and its files at it",
			Sources: cli.EnvVars("PUBLIC_URL"),
		},
		&cli.StringFlag{
			Name:    "oidc-scopes",
			Usage:   "the `SCOPES` asked for at sign-in, separated by spaces, such as adding groups",
			Value:   defaultOIDCScopes,
			Sources: cli.EnvVars("OIDC_SCOPES"),
		},
		&cli.StringFlag{
			Name:    "token-audience",
			Usage:   "the `AUDIENCE` a token a CI or cloud mints must carry. Unset, it's the public URL",
			Sources: cli.EnvVars("TOKEN_AUDIENCE"),
		},
		&cli.StringFlag{
			Name:    "oidc-allow",
			Usage:   "the allow rules, as a JSON list of claim maps, each naming iss: see docs/authentication.md",
			Sources: cli.EnvVars("OIDC_ALLOW"),
		},
	}
}

// defaultOIDCScopes are what OIDC's sign-in needs to say who someone is.
const defaultOIDCScopes = "openid email profile"

// authenticator builds the server's authenticator from its flags, or nil
// when no issuer is set, so the server is open, which it logs. A server
// pointed at an issuer and set up wrongly refuses to start.
// docqet:implements mechanism:oidc-authentication
// docqet:tradeoff tradeoff:open-unless-set-up
func authenticator(ctx context.Context, cmd *cli.Command, logger *slog.Logger) (*auth.Authenticator, error) {
	if cmd.String("oidc-issuer") == "" {
		if cmd.String("oidc-allow") != "" {
			return nil, errors.New("OIDC_ALLOW is set without OIDC_ISSUER, so it would be ignored: set the issuer too")
		}
		logger.WarnContext(ctx, "sign-in is off: the server lets in anyone who can reach it. Set OIDC_ISSUER to turn it on")
		return nil, nil
	}
	a, err := auth.New(ctx, auth.Config{
		Issuer:        cmd.String("oidc-issuer"),
		ClientID:      cmd.String("oidc-client-id"),
		ClientSecret:  cmd.String("oidc-client-secret"),
		PublicURL:     cmd.String("public-url"),
		Scopes:        strings.Fields(cmd.String("oidc-scopes")),
		TokenAudience: cmd.String("token-audience"),
		Allow:         cmd.String("oidc-allow"),
	})
	if err != nil {
		return nil, err
	}
	if a.LetsEveryoneIn() {
		logger.WarnContext(ctx, "no allow rule names OIDC_ISSUER, so everyone it signs in is let in", "issuer", cmd.String("oidc-issuer"))
	}
	logger.InfoContext(ctx, "sign-in is on", "issuer", cmd.String("oidc-issuer"))
	return a, nil
}
