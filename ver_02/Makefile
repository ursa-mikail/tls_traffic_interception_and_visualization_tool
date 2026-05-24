.PHONY: up down clean certs dev-backend dev-frontend build logs

## Start all services
up:
	./scripts/up.sh

## Stop all services
down:
	./scripts/down.sh

## Full cleanup (volumes, images, certs)
clean:
	./scripts/clean.sh

## Generate TLS certificates only
certs:
	cd backend && go run ./cmd/genmitm ./certs

## Run backend locally (requires postgres running)
dev-backend:
	cd backend && go run ./cmd/server

## Run frontend dev server
dev-frontend:
	cd frontend && npm run dev

## Build frontend
build-frontend:
	cd frontend && npm install && npm run build

## Build backend binary
build-backend:
	cd backend && go build -o tlsvision ./cmd/server

## View live logs
logs:
	docker compose -f docker/docker-compose.yml logs -f

## Run MITM proxy standalone
mitm:
	cd backend && go run ./cmd/proxy

## Pull latest dependencies
deps:
	cd backend && go mod tidy
	cd frontend && npm install
