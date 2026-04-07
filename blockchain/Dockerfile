# ── Stage 1: deps + compile ───────────────────────────────────────────────────
FROM node:20-alpine AS build
WORKDIR /app

COPY package.json package-lock.json* hardhat.config.js ./
COPY contracts ./contracts/

RUN npm ci --ignore-scripts \
 && npx hardhat compile

# ── Stage 2: runtime ─────────────────────────────────────────────────────────
FROM node:20-alpine AS runtime
WORKDIR /app

RUN apk add --no-cache curl \
 && addgroup -S appgroup && adduser -S appuser -G appgroup

COPY --from=build --chown=appuser:appgroup /app/node_modules ./node_modules/
COPY --from=build --chown=appuser:appgroup /app/artifacts    ./artifacts/
COPY --from=build --chown=appuser:appgroup /app/cache        ./cache/
COPY --chown=appuser:appgroup hardhat.config.js package.json ./
COPY --chown=appuser:appgroup contracts  ./contracts/
COPY --chown=appuser:appgroup scripts    ./scripts/

USER appuser

EXPOSE 8545

HEALTHCHECK --interval=10s --timeout=5s --start-period=15s --retries=10 \
  CMD curl -sf -X POST -H 'Content-Type:application/json' \
      -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}' \
      http://localhost:8545 || exit 1

# Start node; deploy script runs separately via docker-compose
CMD ["npx", "hardhat", "node", "--hostname", "0.0.0.0"]
