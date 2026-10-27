.PHONY: install Lab-01/backend Lab-01/frontend dev test help

.DEFAULT_GOAL := help

# Default package managers (can be overridden from CLI, e.g., 'make install PM=pnpm')
PM ?= pnpm
PY ?= uv

help: ## Show available Makefile commands
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-15s\033[0m %s\n", $$1, $$2}'

install: ## Install dependencies for both Python and Lab-01/frontend (supports PM=npm|pnpm|yarn, PY=uv|pip)
	ifeq ($(PY),uv)
		cd Lab-01/backend && uv sync
	else
		cd Lab-01/backend && pip install -r requirements.txt
	endif
	cd Lab-01/frontend && $(PM) install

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

dev: ## Run both Lab-01/backend and Lab-01/frontend concurrently (Ctrl+C kills both)
	@trap 'kill 0' EXIT; \
	if [ "$(PY)" = "uv" ]; then \
		cd Lab-01/backend && uv run uvicorn main:app --reload --port 8000 & \
	else \
		cd Lab-01/backend && uvicorn main:app --reload --port 8000 & \
	fi; \
	if [ "$(PM)" = "pnpm" ]; then \
		cd Lab-01/frontend && pnpm start & \
	elif [ "$(PM)" = "yarn" ]; then \
		cd Lab-01/frontend && yarn start & \
	else \
		npm --prefix Lab-01/frontend start & \
	fi; \
	wait

test: ## Run Lab-01/backend test file to verify algorithms (supports PY=uv|pip)
	ifeq ($(PY),uv)
		cd Lab-01/backend && uv run test.py
	else
		cd Lab-01/backend && python test.py
	endif