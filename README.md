# VoteChain — Decentralised Voting Platform

A production-grade, full-stack blockchain voting system built with Next.js 14, Node.js, Hardhat, Ethereum, MySQL, and Redis.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Docker Compose                        │
│                                                             │
│  ┌──────────┐   ┌──────────┐   ┌──────────┐  ┌─────────┐  │
│  │ Frontend │   │ Backend  │   │ Hardhat  │  │  MySQL  │  │
│  │ Next.js  │──▶│ Node.js  │──▶│  Node    │  │  8.2    │  │
│  │   :3000  │   │  :4000   │   │  :8545   │  │  :3306  │  │
│  └──────────┘   └────┬─────┘   └──────────┘  └─────────┘  │
│                       │                                      │
│                  ┌────▼─────┐   ┌──────────┐                │
│                  │  Redis   │   │ Deployer │ (one-shot job) │
│                  │  :6379   │   │ (Hardhat)│                │
│                  └──────────┘   └──────────┘                │
└─────────────────────────────────────────────────────────────┘
```

### Stack

| Layer       | Technology                          |
|-------------|-------------------------------------|
| Smart Contract | Solidity 0.8.24 + OpenZeppelin   |
| Chain runtime  | Hardhat local node / Sepolia     |
| Backend        | Node.js 20, Express, TypeScript  |
| ORM            | Prisma + MySQL 8                 |
| Cache / RL     | Redis 7 (ioredis, sliding window)|
| Auth           | JWT (access 15m / refresh 7d)    |
| Image compress | Sharp → WebP                     |
| Frontend       | Next.js 14 App Router, TypeScript|
| Styling        | Tailwind CSS (no component libs) |
| Web3 Client    | ethers v6 + MetaMask             |
| Containers     | Docker multi-stage + Compose     |

---

## Features

### Smart Contract (`DecentralizedVoting.sol`)
- ✅ Create elections with custom start/end times
- ✅ Add up to 50 candidates with IPFS image hashes
- ✅ Open elections (public) or restricted (allow-list)
- ✅ Vote delegation (optional per election)
- ✅ Batch voter registration for restricted elections
- ✅ On-chain winner determination
- ✅ Admin pause / emergency cancel
- ✅ Full event emission for all state changes
- ✅ Custom errors (gas-efficient)
- ✅ Reentrancy guard + Pausable

### Backend API
- ✅ JWT authentication with refresh token rotation
- ✅ Redis sliding-window rate limiting on every endpoint
- ✅ Token blacklisting on logout (Redis)
- ✅ On-chain tx verification before recording votes in MySQL
- ✅ Audit log for all sensitive actions
- ✅ Image compression pipeline (Sharp → WebP, 800px max)
- ✅ Prisma ORM with full MySQL schema + migrations
- ✅ Redis caching for election lists (30s TTL) and results

### Frontend
- ✅ Next.js 14 App Router with server components
- ✅ Auth page (login + register toggle)
- ✅ Election browser with status filter + live search
- ✅ Election detail with real-time countdown timer
- ✅ One-click MetaMask vote flow with confirmation modal
- ✅ Pure CSS results bar chart (no charting library)
- ✅ Dashboard with vote history and wallet management
- ✅ Create election form with dynamic candidate builder
- ✅ Fully responsive, dark terminal aesthetic

---

## Quick Start

### Prerequisites
- Docker ≥ 24 and Docker Compose v2
- MetaMask browser extension (for voting)

### 1. Clone and configure

```bash
git clone <repo>
cd blockchain-voting
cp .env.example .env
# Edit .env — change all passwords and secrets before any deployment
```

### 2. Start the stack

```bash
docker compose up --build
```

Compose will:
1. Start MySQL and Redis
2. Launch the Hardhat local node
3. Run the **deployer** (one-shot) to compile + deploy the contract
4. Copy `deployment.json` to `backend/src/contracts/` and `frontend/src/lib/contracts/`
5. Start the backend (runs Prisma migrations on boot)
6. Start the frontend

### 3. Open the app

| Service  | URL                         |
|----------|-----------------------------|
| Frontend | http://localhost:3000       |
| Backend  | http://localhost:4000       |
| Hardhat  | http://localhost:8545 (RPC) |

### 4. Import a test wallet

In MetaMask, import the default Hardhat account:
- Private key: `0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80`
- Network: Localhost 8545 (Chain ID: 31337)

> **⚠ NEVER use this key on mainnet or any public network.**

---

## API Reference

### Auth

| Method | Path              | Auth | Description              |
|--------|-------------------|------|--------------------------|
| POST   | /auth/register    | —    | Create account           |
| POST   | /auth/login       | —    | Get access + refresh JWT |
| POST   | /auth/refresh     | —    | Rotate refresh token     |
| POST   | /auth/logout      | ✓    | Blacklist tokens         |
| GET    | /auth/me          | ✓    | Current user             |

### Elections

| Method | Path                      | Auth      | Description             |
|--------|---------------------------|-----------|-------------------------|
| GET    | /elections                | —         | List (paginated, filter)|
| GET    | /elections/:id            | —         | Single election         |
| GET    | /elections/:id/results    | —         | Final results           |
| POST   | /elections                | ORGANIZER | Create election on-chain|
| PATCH  | /elections/:id/status     | ORGANIZER | activate/close/cancel   |
| POST   | /elections/:id/voters     | ORGANIZER | Register voter addresses|

### Votes

| Method | Path                       | Auth | Description              |
|--------|----------------------------|------|--------------------------|
| POST   | /votes/cast                | ✓    | Record verified on-chain vote |
| POST   | /votes/delegate            | ✓    | Record delegation tx     |
| GET    | /votes/status/:electionId  | ✓    | Check if user has voted  |

### Users

| Method | Path                  | Auth | Description     |
|--------|-----------------------|------|-----------------|
| GET    | /users/:id            | ✓    | User profile    |
| PATCH  | /users/:id            | ✓    | Update profile  |
| GET    | /users/me/vote-history| ✓    | Audit log       |

---

## Deploying to Sepolia

1. Add to `.env`:
   ```
   SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/YOUR_KEY
   DEPLOYER_PRIVATE_KEY=0x<your_funded_sepolia_key>
   NEXT_PUBLIC_CHAIN_ID=11155111
   ```

2. In `blockchain/`:
   ```bash
   npm run deploy:sepolia
   ```

3. Update `NEXT_PUBLIC_API_URL` and rebuild the frontend image.

---

## Docker Image Sizes (approximate)

All images use **multi-stage builds** with `node:20-alpine`:

| Image    | Approx. size | Notes                              |
|----------|--------------|------------------------------------|
| backend  | ~180 MB      | Only `dist/` + `node_modules` (prod) |
| frontend | ~120 MB      | Next.js standalone output          |
| hardhat  | ~350 MB      | Includes compile toolchain         |
| mysql    | ~580 MB      | Official mysql:8.2-debian          |
| redis    | ~40 MB       | redis:7.2-alpine                   |

---

## Security Notes

- All secrets must be rotated from `.env.example` defaults
- JWT access tokens expire in **15 minutes**; refresh tokens in **7 days**
- Logout blacklists the access token in Redis for its remaining TTL
- Rate limiting is applied per-route, per-user/IP using a Redis sliding window
- All vote recording cross-verifies the transaction hash on-chain before writing to MySQL
- The Solidity contract uses `nonReentrant`, `Pausable`, and custom errors throughout
- Uploaded images are compressed and renamed by content hash (no original filenames stored)

---

## License

MIT
