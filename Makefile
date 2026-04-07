.PHONY: up down build logs shell-backend shell-db migrate test-contracts clean

# ── Docker Compose ────────────────────────────────────────────────────────────

up:
	docker compose up --build -d

down:
	docker compose down

restart:
	docker compose down && docker compose up --build -d

logs:
	docker compose logs -f --tail=100

logs-backend:
	docker compose logs -f backend

logs-frontend:
	docker compose logs -f frontend

# ── Database ──────────────────────────────────────────────────────────────────

migrate:
	docker compose exec backend npx prisma migrate deploy

studio:
	cd backend && npx prisma studio

# ── Shells ────────────────────────────────────────────────────────────────────

shell-backend:
	docker compose exec backend sh

shell-db:
	docker compose exec mysql mysql -u$${MYSQL_USER} -p$${MYSQL_PASSWORD} $${MYSQL_DATABASE}

shell-redis:
	docker compose exec redis redis-cli -a $${REDIS_PASSWORD}

# ── Blockchain ────────────────────────────────────────────────────────────────

deploy-local:
	cd blockchain && npx hardhat run scripts/deploy.js --network localhost

test-contracts:
	cd blockchain && npx hardhat test

compile:
	cd blockchain && npx hardhat compile

# ── Dev (without Docker) ──────────────────────────────────────────────────────

dev-node:
	cd blockchain && npx hardhat node

dev-backend:
	cd backend && npm run dev

dev-frontend:
	cd frontend && npm run dev

# ── Cleanup ───────────────────────────────────────────────────────────────────

clean:
	docker compose down -v --remove-orphans
	rm -rf blockchain/artifacts blockchain/cache
	rm -f backend/src/contracts/deployment.json
	rm -f frontend/src/lib/contracts/deployment.json
