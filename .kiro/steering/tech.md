# Tech Stack

## Runtime & Package Management

- **Bun** — JavaScript runtime and package manager used across all services (server, item-images, scripts)
- **Node.js / npm** — used at the root workspace level for orchestration scripts

## Client (`client/`)

- **Vue 3** with Composition API (`<script setup>` style)
- **TypeScript** throughout
- **Pinia** for state management (single `game` store)
- **Vue Router 4** for client-side routing
- **Vite** as the build tool and dev server
- **Vitest** for unit testing with `@vue/test-utils`
- **ESLint** (flat config, `eslint.config.ts`) + **Prettier** for linting and formatting
  - Prettier config: no semicolons, single quotes, 100 char print width

## Server (`server/`)

- **Bun** WebSocket server (`ws` library + Bun native WebSocket)
- **TypeScript**
- **AWS SDK v3**: DynamoDB, Bedrock Runtime, Cognito Identity Provider, S3
- **Amazon Bedrock** for LLM calls — primary model `us.anthropic.claude-sonnet-4-6`, fallback `us.amazon.nova-pro-v1:0` with 5-minute cooldown and automatic retry
- **Amazon Cognito** for user authentication
- **DynamoDB** for persistent storage (items, inventory, location, users, personas)
- Bun's built-in test runner for server tests

## Item Images Service (`item-images/`)

- **Bun** HTTP server
- **Amazon Bedrock**: Nova Canvas for image generation, Titan Text Embeddings v2 for vector search
- **Amazon MemoryDB** (Redis-compatible) as vector database for image deduplication
- **S3** for image storage, **CloudFront** for distribution
- **sharp** for image processing

## Infrastructure

- **Docker / Podman Compose** for local development
- **AWS CloudFormation** (YAML) for infrastructure as code — stacks for DynamoDB, Cognito, Fargate, S3, CloudFront, MemoryDB
- Local DynamoDB via `amazon/dynamodb-local` Docker image
- AWS ECS Fargate for production deployment

---

## Common Commands

### Local Development (Docker/Podman)

```sh
# Build and start the full stack with hot reload
podman compose build && podman compose up --watch --remove-orphans --timeout 0 --force-recreate

# Bootstrap DynamoDB tables (first run only, or after schema changes)
podman exec server mkdir -p /app/server/iac
podman cp scripts/bootstrap-local-dynamodb.js server:/app/
podman cp server/iac/dynamodb.yml server:/app/server/iac/
podman exec server bun run /app/bootstrap-local-dynamodb.js

# Deploy Cognito resources to AWS (required before first run)
./scripts/deploy-cognito.sh game-auth
```

### Without Containers

```sh
# Install dependencies
bun install          # root
cd client && bun install
cd server && bun install

# Run client dev server
cd client && bun run dev

# Run server with hot reload
cd server && bun --watch server.ts

# Bootstrap DynamoDB
bun ./scripts/bootstrap-local-dynamodb.js
```

### Client Scripts

```sh
cd client
bun run dev          # Vite dev server
bun run build        # Type-check + production build
bun run type-check   # vue-tsc type checking only
bun run lint         # ESLint with auto-fix
bun run format       # Prettier format src/
bun run test:unit    # Vitest (watch mode)
```

### Server Scripts

```sh
cd server
bun test             # Run tests (bail on first failure, JUnit output)
bun run bootstrap-dynamodb  # Bootstrap local DynamoDB tables
```
