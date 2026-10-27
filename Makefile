.PHONY: install backend frontend dev test help

.DEFAULT_GOAL := help

# Default package managers (can be overridden from CLI, e.g., 'make install PM=pnpm')
PM ?= pnpm
PY ?= uv

help: ## Show available Makefile commands
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-15s\033[0m %s\n", $$1, $$2}'

install: ## Install dependencies for both Python and Frontend (supports PM=npm|pnpm|yarn, PY=uv|pip)
	ifeq ($(PY),uv)
		cd backend && uv sync
	else
		cd backend && pip install -r requirements.txt
	endif
	cd frontend && $(PM) install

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

test: ## Run backend test file to verify algorithms (supports PY=uv|pip)
	ifeq ($(PY),uv)
		cd backend && uv run test.py
	else
		cd backend && python test.py
	endif