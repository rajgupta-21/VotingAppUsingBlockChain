# ── Stage 1: deps ────────────────────────────────────────────────────────────
FROM node:20-alpine AS deps
WORKDIR /app

# Only copy manifests first — maximises layer cache hits
COPY package.json package-lock.json* ./
COPY prisma/schema.prisma ./prisma/

RUN npm ci --omit=dev --ignore-scripts \
 && npx prisma generate

# ── Stage 2: build ────────────────────────────────────────────────────────────
FROM node:20-alpine AS build
WORKDIR /app

COPY package.json package-lock.json* tsconfig.json ./
COPY prisma ./prisma/

# Install all deps (including devDeps for build)
RUN npm ci --ignore-scripts \
 && npx prisma generate

COPY src ./src/

RUN npm run build

# ── Stage 3: runtime ─────────────────────────────────────────────────────────
FROM node:20-alpine AS runtime
WORKDIR /app

# Prisma's query engine binary requires OpenSSL at runtime on Alpine.
# curl is used for the healthcheck (busybox wget lacks --post-data support).
RUN apk add --no-cache openssl curl \
 && addgroup -S appgroup && adduser -S appuser -G appgroup

# Only copy what's needed at runtime
COPY --from=deps  --chown=appuser:appgroup /app/node_modules  ./node_modules/
COPY --from=build --chown=appuser:appgroup /app/dist          ./dist/
COPY --from=build --chown=appuser:appgroup /app/prisma        ./prisma/

# Copy package.json for "main" field resolution
COPY --chown=appuser:appgroup package.json ./

# Create upload dir
RUN mkdir -p /tmp/uploads && chown appuser:appgroup /tmp/uploads

USER appuser

EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=10s --start-period=20s --retries=5 \
  CMD curl -sf http://localhost:4000/health || exit 1

CMD ["node", "dist/index.js"]
