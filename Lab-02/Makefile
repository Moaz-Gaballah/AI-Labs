.PHONY: install backend frontend dev test help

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

install: ## Install dependencies for both Python and frontend (supports PM=npm|pnpm|yarn, PY=uv|pip)
	cd backend && $(PY_INSTALL)
	cd frontend && $(FRONT_INSTALL)

backend: ## Run the FastAPI backend independently (supports PY=uv|pip)
	ifeq ($(PY),uv)
		cd backend && uv run uvicorn main:app --reload --port 8000
	else
		cd backend && uvicorn main:app --reload --port 8000
	endif

frontend: ## Run the Angular frontend independently (supports PM=npm|pnpm|yarn)
	ifeq ($(PM),pnpm)
		cd frontend && pnpm start
	else ifeq ($(PM),yarn)
		cd frontend && yarn start
	else
		npm --prefix frontend start
	endif

dev: ## Run both backend and frontend concurrently (Ctrl+C kills both)
	@trap 'kill 0' EXIT; \
	if [ "$(PY)" = "uv" ]; then \
		cd backend && uv run uvicorn main:app --reload --port 8000 & \
	else \
		cd backend && uvicorn main:app --reload --port 8000 & \
	fi; \
	if [ "$(PM)" = "pnpm" ]; then \
		cd frontend && pnpm start & \
	elif [ "$(PM)" = "yarn" ]; then \
		cd frontend && yarn start & \
	else \
		npm --prefix frontend start & \
	fi; \
	wait

test: ## Run backend test file to verify algorithms if available (supports PY=uv|pip)
	ifeq ($(PY),uv)
		cd backend && uv run test.py
	else
		cd backend && python test.py
	endif