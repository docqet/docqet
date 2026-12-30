.PHONY: help install build up down nuke logs migrate run apply examples preview reload ui ui-build ui-lint feedback-demo feedback-samples updates-samples fix fmt lint vet docs-lint check test test-integration test-acceptance test-e2e test-react eval-kit

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-20s\033[0m %s\n", $$1, $$2}'

## --- The docqet command ---

VERSION ?= $(shell git describe --tags --always --dirty 2>/dev/null || echo dev)

# Where go install puts it: GOBIN, or GOPATH's bin when that's unset.
GO_BIN = $(or $(shell go env GOBIN),$(shell go env GOPATH)/bin)

install: ## Install docqet, and dqt beside it, into your Go bin, to use in any project (docqet serve has its UI only if ui/dist is built)
	go install -ldflags "-X main.version=$(VERSION)" ./api/cmd/docqet
	ln -sf docqet "$(GO_BIN)/dqt"

## --- Local stack ---

build: ## Build and start the local stack
	docker compose up -d --build

up: ## Start the local stack
	docker compose up -d

down: ## Stop the local stack
	docker compose down

nuke: ## Stop the local stack and destroy its volumes
	docker compose down -v

logs: ## Follow the server's logs
	docker compose logs -f app

# Where the local server is, in Docker or not: compose.override.yml publishes
# Docker's here. docqet serve's own default stays 8080.
LOCAL_PORT ?= 8090
DOCQET_SERVER ?= http://localhost:$(LOCAL_PORT)

migrate: ## Bring the local server's database, data/docqet.db, up to date
	go run ./api/cmd/docqet migrate

run: ## Run the server locally, outside Docker, on localhost:8090, as Docker's is, so stop that one first, with its API docs at /docs/api and feedback and updates on, migrating its database first
	go run ./api/cmd/docqet serve --port $(LOCAL_PORT) --migrate --feature-feedback-enabled --feature-updates-enabled --config packages/react/demo/config.yaml

apply: ## Send Docqet's own new commits to the local server, or to another with DOCQET_SERVER=<url>
	DOCQET_SERVER=$(DOCQET_SERVER) go run ./api/cmd/docqet apply

# The examples are folders in this repository, not repositories of their own,
# so each one's state is sent as it is, at this repository's HEAD, rather
# than by docqet apply. Needs jq.
examples: ## Load the examples into the local server, for the UI to show
	@sha=$$(git rev-parse HEAD); at=$$(git show -s --format=%cI HEAD); \
	for state in $$(find examples -path '*/.docqet/state.json' | sort); do \
		id=$$(jq -r .project.id $$state); product=$$(jq -r '(.product // .project).id' $$state); \
		jq -c --arg at "$$at" '{parents: [], committedAt: $$at, state: .}' $$state | \
			curl -sf -o /dev/null -w "$$id %{http_code}\n" -X PUT -H 'Content-Type: application/json' \
				--data-binary @- $(DOCQET_SERVER)/api/v1/products/$$product/projects/$$id/commits/$$sha || exit 1; \
	done

## --- Dogfooding: Docqet on its own docs ---

# The stack is always built, so it matches this code. The docs aren't part of
# the image, so after a change to only them Docker has nothing to build.
preview: ## See Docqet's own docs, uncommitted changes included, in the browser: again after each change, then reload the page
	@test -f compose.override.yml || cp compose.override.example.yml compose.override.yml
	docker compose up -d --build --wait
	@go run ./api/cmd/docqet preview --port $(LOCAL_PORT)

reload: preview ## make preview, with the examples loaded too
	@$(MAKE) --no-print-directory examples DOCQET_SERVER=http://localhost:$(LOCAL_PORT)

## --- UI ---

ui: ## Run the UI's dev server, over the local server's API: make run, then make apply or make examples

	cd ui && npm install && npm run dev

ui-build: ## Build the UI into ui/dist, for go build to embed
	cd ui && npm ci && npm run build

ui-lint: ## Lint the UI and check its formatting: cd ui && npm run format fixes it
	cd ui && npm run lint && npm run format:check

## --- Feedback and updates, prototypes ---

feedback-demo: ## Run a made-up app to give feedback, read what's new and see how stable each part is in, on localhost:5180, over the local server: make install, make run, then make examples
	cd packages/react && npm install && DOCQET_SERVER=$(DOCQET_SERVER) npm run demo

feedback-samples: ## Give the local server some made-up feedback, to sort
	DOCQET_SERVER=$(DOCQET_SERVER) node packages/react/demo/samples.mjs

updates-samples: ## Publish some made-up updates on the local server, to read, then start the demo app
	DOCQET_SERVER=$(DOCQET_SERVER) node packages/react/demo/updates.mjs

## --- Quality ---

fix:
	go fix ./...

fmt:
	go fmt ./...

lint:
	golangci-lint run

vet:
	go vet ./...

docs-lint:
	cd api && npx redocly lint

check: fix fmt vet lint docs-lint ui-lint ## Everything to check before committing

## --- Tests ---

test: ## Run tests
	go test ./...

test-integration: ## Run integration tests, against compose.yml's libsql, postgres and ministack services
	docker compose up -d --wait libsql postgres ministack
	TEST_TURSO_URL=http://127.0.0.1:8091 TEST_POSTGRES_URL=postgres://docqet:docqet@127.0.0.1:8092/docqet TEST_S3_URL=http://127.0.0.1:8093 go test -count=1 -tags integration ./...

test-acceptance: ## Run the acceptance tests, api/tests/acceptance's Gherkin
	go test -count=1 -tags acceptance -run '^TestAcceptance$$' ./...

test-e2e: ## Run the end-to-end tests: the built command on the examples, then the server's API with Playwright
	go test -count=1 -tags e2e ./api/tests/e2e/...
	cd api && npm ci && npx playwright test

test-react: ## Run the React library's tests: made-up apps, built with it and the docqet command
	cd packages/react && npm ci && npm test

eval-kit: ## Score how an agent following the kit records api/tests/kiteval's scenarios: costs tokens. KITEVAL_RUN=<scenario>, KITEVAL_MODEL, KITEVAL_CLAUDE
	go test -count=1 -v -tags kiteval -timeout 60m -run '^TestKit$$/$(KITEVAL_RUN)' ./api/tests/kiteval/...
