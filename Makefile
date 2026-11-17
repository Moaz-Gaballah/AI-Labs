.PHONY: install Lab-01/backend Lab-01/frontend Lab-02/backend Lab-02/frontend dev test help

.DEFAULT_GOAL := help

# Default package managers (can be overridden from CLI, e.g., 'make install PM=pnpm')
PM ?= pnpm
PY ?= uv

# Pick commands once, up here, instead of branching inside every recipe
ifeq ($(PY),uv)
  PY_INSTALL = uv sync
  PY_RUN     = uv run uvicorn main:app --reload --port 8000
  PY_TEST    = uv run test.py
else
  PY_INSTALL = pip install -r requirements.txt
  PY_RUN     = uvicorn main:app --reload --port 8000
  PY_TEST    = python test.py
endif

# pnpm/yarn/npm all support "<pm> start" and "<pm> install" inside the dir
FRONT_INSTALL = $(PM) install
FRONT_RUN     = $(PM) start

help: ## Show available Makefile commands
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-15s\033[0m %s\n", $$1, $$2}'

install: ## Install dependencies for Python and frontends across all labs (supports PM=npm|pnpm|yarn, PY=uv|pip)
	cd Lab-01/backend && $(PY_INSTALL)
	cd Lab-01/frontend && $(FRONT_INSTALL)
	cd Lab-02/backend && $(PY_INSTALL)
	cd Lab-02/frontend && $(FRONT_INSTALL)

Lab-01/backend: ## Run the FastAPI Lab-01/backend independently (supports PY=uv|pip)
	ifeq ($(PY),uv)
		cd Lab-01/backend && uv run uvicorn main:app --reload --port 8000
	else
		cd Lab-01/backend && uvicorn main:app --reload --port 8000
	endif

Lab-01/frontend: ## Run the Angular Lab-01/frontend independently (supports PM=npm|pnpm|yarn)
	ifeq ($(PM),pnpm)
		cd Lab-01/frontend && pnpm start
	else ifeq ($(PM),yarn)
		cd Lab-01/frontend && yarn start
	else
		npm --prefix Lab-01/frontend start
	endif

Lab-02/backend: ## Run the FastAPI Lab-02/backend independently (supports PY=uv|pip)
	ifeq ($(PY),uv)
		cd Lab-02/backend && uv run uvicorn main:app --reload --port 8000
	else
		cd Lab-02/backend && uvicorn main:app --reload --port 8000
	endif

Lab-02/frontend: ## Run the Angular Lab-02/frontend independently (supports PM=npm|pnpm|yarn)
	ifeq ($(PM),pnpm)
		cd Lab-02/frontend && pnpm start
	else ifeq ($(PM),yarn)
		cd Lab-02/frontend && yarn start
	else
		npm --prefix Lab-02/frontend start
	endif

dev: ## Run both Lab-02/backend and Lab-02/frontend concurrently (Ctrl+C kills both)
	@trap 'kill 0' EXIT; \
	if [ "$(PY)" = "uv" ]; then \
		cd Lab-02/backend && uv run uvicorn main:app --reload --port 8000 & \
	else \
		cd Lab-02/backend && uvicorn main:app --reload --port 8000 & \
	fi; \
	if [ "$(PM)" = "pnpm" ]; then \
		cd Lab-02/frontend && pnpm start & \
	elif [ "$(PM)" = "yarn" ]; then \
		cd Lab-02/frontend && yarn start & \
	else \
		npm --prefix Lab-02/frontend start & \
	fi; \
	wait

test: ## Run Lab-01/backend test file to verify algorithms (supports PY=uv|pip)
	ifeq ($(PY),uv)
		cd Lab-01/backend && uv run test.py
	else
		cd Lab-01/backend && python test.py
	endif