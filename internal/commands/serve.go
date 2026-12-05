package commands

import (
	"context"
	"database/sql"
	"errors"
	"log/slog"
	"net"
	"net/http"
	"os"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/urfave/cli/v3"

	"github.com/docqet/docqet/internal/database"
	httphandlers "github.com/docqet/docqet/internal/handlers/http"
	"github.com/docqet/docqet/internal/logs"
	"github.com/docqet/docqet/internal/repositories/sqlite"
	"github.com/docqet/docqet/internal/services"
	"github.com/docqet/docqet/internal/state"
)

// shutdownTimeout bounds how long in-flight requests have to finish once
// shutdown starts, before the server stops waiting.
const shutdownTimeout = 10 * time.Second

// ServeCommand runs the Docqet server: it takes each project's states from
// `docqet apply`, keeps them in SQLite and hands them back, and serves the
// API's docs, a readiness probe and the UI, over each project's latest
// applied state.
func ServeCommand() *cli.Command {
	return &cli.Command{
		Name:     "serve",
		Category: serving,
		Usage:    "Run the Docqet server",
		Flags: append([]cli.Flag{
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
		}, databaseFlags()...),
		Action: func(ctx context.Context, cmd *cli.Command) error {
			logger := logs.New(os.Stderr, cmd.String("log-level"), cmd.String("log-format"))
			c := databaseConfig(cmd)
			logger.InfoContext(ctx, "starting docqet server", "version", cmd.Root().Version, "database_provider", c.Provider, "database", c.Name())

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

			handler, err := router(logger, nil, db, c.Provider, nil)
			if err != nil {
				return err
			}
			return run(ctx, logger, net.JoinHostPort("", cmd.String("port")), handler)
		},
	}
}

// router builds the handler `serve` and `ui` serve: the API under /api/v1, its
// docs under /docs, and the UI under everything else, which reads only the
// API. With db, the server's database of the database provider names, the
// API takes and serves applied states, and its resources are each project's
// latest. Without it, they're the states source returns. With files, for `docqet ui` alone, the API also
// hands the UI the files places are in, from the working tree.
func router(logger *slog.Logger, source services.StateSource, db *sql.DB, provider string, files *httphandlers.SourceHandler) (http.Handler, error) {
	uiHandler, err := httphandlers.NewUIHandler()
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
	var projects *httphandlers.ProjectsHandler
	if db != nil {
		health.AddDependency("database", provider, db.PingContext)
		stateService := services.NewStateService(sqlite.NewStateRepository(db), sqlite.NewUnitOfWork(db))
		projects = httphandlers.NewProjectsHandler(logger, stateService)
		source = latestStates(stateService)
	}
	products := httphandlers.NewProductsHandler(logger, services.NewReadService(source))
	health.Start()

	r := chi.NewRouter()
	r.Route("/api/v1", func(api chi.Router) {
		// Health stays public so infrastructure probes, such as Compose's
		// healthcheck, reach it without a token.
		health.RegisterRoutes(api)
		if projects != nil {
			projects.RegisterRoutes(api)
		}
		products.RegisterRoutes(api)
		if files != nil {
			files.RegisterRoutes(api)
		}
	})
	docsHandler.RegisterRoutes(r)
	uiHandler.RegisterRoutes(r)
	return r, nil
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
