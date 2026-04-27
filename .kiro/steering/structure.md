# Project Structure

## Top-Level Layout

```
/
├── client/          # Vue 3 frontend (game UI)
├── server/          # Bun WebSocket game server
├── item-images/     # Bun HTTP service for AI image generation
├── scripts/         # Dev/ops shell and JS scripts
├── docker/          # Local Docker volume data (e.g. DynamoDB)
├── docs/            # Architecture, setup, and API documentation
├── docker-compose.yml
├── dev.env          # Environment variables for local Docker stack
└── launch.ts        # Root-level dev launcher
```

## Client (`client/src/`)

```
src/
├── views/           # Route-level page components (HomeView, GameView, SignInView, SignUpView)
├── components/      # Reusable Vue UI components (game objects, dialogs, HUD)
├── stores/          # Pinia stores — single store: game.ts
├── systems/         # Game logic classes, each owning a domain:
│   ├── socket-system.ts      # WebSocket connection, event bus, server message dispatch
│   ├── physics-system.ts     # Movement, collision, gravity
│   ├── game-object-system.ts # Tracks all rendered game objects
│   ├── item-system.ts        # Item state and sync
│   ├── inventory-system.ts   # Inventory state and sync
│   ├── persona-system.ts     # Player persona state
│   ├── focus-system.ts       # UI focus/modal stack management
│   └── preloader-system.ts   # Asset preloading
├── composables/     # Vue composables (e.g. useEscapeKeyHandler)
├── utils/           # Pure utility functions (physics math, item helpers, world init)
├── assets/          # Static images and CSS
└── router/          # Vue Router configuration
```

**Patterns:**
- All game logic lives in `systems/`, not in components or the store
- The Pinia `game` store wires systems together and exposes their methods — components only interact with the store
- Systems communicate via the `SocketSystem` event bus (`addEventListener` / `emitEvent`)
- Vue components use `<script setup>` with TypeScript

## Server (`server/`)

```
server/
├── handlers/        # One file per WebSocket message type (pull-item, use-skill, sell-item, etc.)
│   └── __tests__/   # Handler-level tests
├── llm/             # Bedrock LLM integration
│   ├── model.ts     # invoke() and invokeStream() with model fallback logic
│   └── prompts.ts   # All LLM prompt construction
├── state/           # DynamoDB data access layer
│   ├── item-store.ts
│   └── user-store.ts
├── utils/           # Shared utilities (message formatting, password hashing)
├── mocks/           # Mock data for local testing
├── __tests__/       # Integration tests
├── types.ts         # All WebSocket message type definitions
├── config.ts        # Centralised config from env vars
└── server.ts        # Entry point — WebSocket server and message router
```

**Patterns:**
- Each incoming WebSocket message type maps 1:1 to a handler file in `handlers/`
- Handlers receive `ConnectionState` (holds the WebSocket + userId) and the typed message
- All LLM calls go through `llm/model.ts` — never call Bedrock directly from handlers
- All DynamoDB access goes through `state/` — never use the AWS SDK directly in handlers
- Config is always read from `config.ts` — never read `process.env` directly elsewhere

## Item Images Service (`item-images/`)

```
item-images/
├── handlers/        # HTTP route handlers (image-handler.ts)
├── lib/             # Core logic (item-image.ts — vector match + generation)
├── state/           # State helpers
├── scripts/         # Utility scripts
└── server.ts        # Bun HTTP server entry point
```

## Infrastructure (`*/iac/`)

Each service has its own `iac/` folder with CloudFormation YAML templates and a `deploy.sh` script. Infrastructure is never mixed with application code.

## Docs (`docs/`)

Key reference documents:
- `architecture.md` — system architecture and data flow diagrams
- `server-messages.md` — all WebSocket message types (client → server)
- `client-events.md` — all internal client event types
- `local-setup.md` — local dev setup instructions
- `appsec-overview.md` — security overview
