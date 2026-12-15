.PHONY: help install build up down nuke logs migrate run apply examples reload ui ui-build ui-lint fix fmt lint vet docs-lint check test test-integration test-acceptance test-e2e eval-kit

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-20s\033[0m %s\n", $$1, $$2}'

## --- The docqet command ---

VERSION ?= $(shell git describe --tags --always --dirty 2>/dev/null || echo dev)

# Where go install puts it: GOBIN, or GOPATH's bin when that's unset.
GO_BIN = $(or $(shell go env GOBIN),$(shell go env GOPATH)/bin)

install: ## Install docqet, and dqt beside it, into your Go bin, to use in any project (the UI is embedded only if ui/dist is built)
	go install -ldflags "-X main.version=$(VERSION)" ./cmd/docqet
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

migrate: ## Bring the local server's database, data/docqet.db, up to date
	go run ./cmd/docqet migrate

run: ## Run the server locally, outside Docker, on localhost:8080, with its API docs at /docs/api, migrating its database first
	go run ./cmd/docqet serve --migrate

DOCQET_SERVER ?= http://localhost:8080

apply: ## Send Docqet's own new commits to the local server: DOCQET_SERVER=http://localhost:8090 for Docker's
	DOCQET_SERVER=$(DOCQET_SERVER) go run ./cmd/docqet apply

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

# Docker's server, which compose.override.yml publishes on localhost:8090.
DOCKER_SERVER ?= http://localhost:8090

# Docqet has been a project since the commit that added its docqet.yaml, and
# every commit since is indexed again with this code. apply sends only
# commits, so the working tree is then sent in place of HEAD's state, with
# HEAD's parents and time. HEAD is read once for that, and apply
# runs again first, so a commit made while the stack rebuilds is sent too.
# The examples are loaded last, as make examples loads them. Needs jq.
reload: ## Rebuild the Docker stack from this code, send it HEAD again, show the working tree as HEAD, and load the examples
	docker compose up -d --build
	@until curl -sf -o /dev/null $(DOCKER_SERVER)/api/v1/readyz; do sleep 1; done
	DOCQET_SERVER=$(DOCKER_SERVER) go run ./cmd/docqet apply --replace --from HEAD
	@sha=$$(git rev-parse HEAD); url=$(DOCKER_SERVER)/api/v1/products/docqet/projects/docqet/commits/$$sha; \
	c=$$(curl -sf $$url) || { echo "Docker's server doesn't have HEAD, $$sha: make reload again" >&2; exit 1; }; \
	go run ./cmd/docqet index --stdout | \
		jq -c --argjson c "$$c" \
			'{parents: $$c.parents, committedAt: $$c.committedAt, state: .}' | \
		curl -sf -o /dev/null -w "working tree as $$sha: %{http_code}\n" -X PUT -H 'Content-Type: application/json' \
			--data-binary @- $$url
	@$(MAKE) --no-print-directory examples DOCQET_SERVER=$(DOCKER_SERVER)

## --- UI ---

ui: ## Run the UI's dev server, over the local server's API: make run, then make apply or make examples

	cd ui && npm install && npm run dev

ui-build: ## Build the UI into ui/dist, for go build to embed
	cd ui && npm ci && npm run build

ui-lint: ## Lint the UI and check its formatting: cd ui && npm run format fixes it
	cd ui && npm run lint && npm run format:check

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
	npx redocly lint

check: fix fmt vet lint docs-lint ui-lint ## Everything to check before committing

## --- Tests ---

test: ## Run tests
	go test ./...

test-integration: ## Run integration tests, against compose.yml's libsql service
	docker compose up -d --wait libsql
	TEST_TURSO_URL=http://127.0.0.1:8091 go test -count=1 -tags integration ./...

test-acceptance: ## Run the acceptance tests, tests/acceptance's Gherkin
	go test -count=1 -tags acceptance -run '^TestAcceptance$$' ./...

test-e2e: ## Run the end-to-end tests: the built command on the examples, then docqet ui's API with Playwright
	go test -count=1 -tags e2e ./tests/e2e/...
	npm ci && npx playwright test

eval-kit: ## Score how an agent following the kit records tests/kiteval's scenarios: costs tokens. KITEVAL_RUN=<scenario>, KITEVAL_MODEL, KITEVAL_CLAUDE
	go test -count=1 -v -tags kiteval -timeout 60m -run '^TestKit$$/$(KITEVAL_RUN)' ./tests/kiteval/...
