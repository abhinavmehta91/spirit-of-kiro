# Spirit of Kiro

![Spirit of Kiro](docs/images/1.png)

> An infinite crafting workshop game — built as a hands-on learning project for modern AI-assisted development.

I built this project to learn and practise the core techniques that make AI-assisted development reliable and repeatable — not just to ship a game, but to get real, working experience with **spec-driven development**, **steering**, **agent hooks**, **MCP servers**, and **vibe coding** using [Kiro](https://kiro.dev). Over 95% of the code was written by prompting Kiro, with each concept applied in a real, non-trivial codebase. The original game exercise this is based on was created by the Kiro team and can be found [here](https://kiro.dev/docs/guides/learn-by-playing/).

If you want to see what these ideas look like in practice — not in a toy example, but in a full-stack game with WebSockets, AWS Bedrock, DynamoDB, and Cognito — this repo is for you.

---

## What You Can Learn Here

If you've heard terms like *spec-driven development*, *vibe coding*, or *agent hooks* and wondered what they look like in practice, this project is for you. Here's a quick tour of the concepts baked into this repo:

### Spec-Driven Development

Rather than asking an AI to "just write the code," spec-driven development breaks work into three structured phases:

1. **Requirements** — What does this feature need to do? Who uses it? What are the edge cases?
2. **Design** — How will it be built? What are the components, data flows, and interfaces?
3. **Tasks** — A concrete, ordered checklist the agent works through to implement the design.

Each spec lives in `.kiro/specs/<feature-name>/` as three files: `requirements.md`, `design.md`, and `tasks.md`. You can see a real example in `.kiro/specs/email-verification-password-reset/`. This structure keeps the AI grounded and gives you a clear paper trail of every decision.

### Steering

Steering files (`.kiro/steering/*.md`) are always-on instructions that shape how the AI behaves across every interaction in the workspace. Think of them as a persistent team handbook the agent always has open. This project uses steering to enforce the tech stack, project structure, product principles, and even agent behavior conventions. You can add your own to guide the AI toward your team's standards without repeating yourself in every prompt.

### Agent Hooks

Hooks let you wire IDE events to automatic agent actions. For example:
- **After saving a file** → run the linter
- **After a spec task completes** → run the test suite
- **Before a write operation** → verify it follows coding standards

Hooks are defined as JSON in `.kiro/hooks/` and can trigger either a shell command or a new agent prompt. They turn the AI from a one-shot assistant into an active participant in your development loop.

### MCP Servers (Model Context Protocol)

MCP servers extend what the agent can do by giving it access to external tools — databases, APIs, knowledge graphs, search indexes, and more. You configure them in `.kiro/settings/mcp.json` (workspace-scoped) or `~/.kiro/settings/mcp.json` (user-scoped). Once connected, the agent can call those tools naturally as part of its work, without you having to copy-paste data back and forth.

### Vibe Coding

Vibe coding is the practice of describing *what you want* in natural language and letting the AI figure out *how* to build it. It works best when the AI has good context — which is exactly what steering files, specs, and structured project layouts provide. This entire game was built that way: game mechanics, UI components, WebSocket protocols, AWS integrations, and all.

---

## The Game

Spirit of Kiro is an infinite crafting workshop. The core loop:

**Pull → Craft → Sell**

### Find Unique Items

Every item is AI-generated: a unique name, description, damage value, and a set of quirks/skills. No two items are the same.

![Items](docs/images/2.png)

### Craft and Improve

![Workbench](docs/images/3.png)

Drop items onto the workbench and use their quirks on each other. Cut, smash, weld, enchant, cook, paint — if there's a verb for it, the AI can probably do it. There are no hardcoded recipes; the AI reasons about outcomes from item metadata.

### Sell

![Appraiser](docs/images/4.png)

The appraiser analyzes your item and pays you a cut of what it's worth. The AI determines the value based on the item's history, properties, and quirks.

---

## Architecture at a Glance

```
Client (Vue 3)  ──WebSocket──▶  Server (Bun)  ──HTTP──▶  Item Images Service (Bun)
                                     │
                              AWS Bedrock (LLM)
                              Amazon Cognito (Auth)
                              DynamoDB (State)
```

- **Client**: Vue 3 + Pinia + Vite. Game logic lives in independent systems (`physics-system`, `socket-system`, `item-system`, etc.) that communicate via an internal event bus.
- **Server**: Bun WebSocket server. Each message type maps to a handler. All AI calls go through `llm/model.ts`; all DB access goes through `state/`.
- **Item Images**: Separate Bun HTTP service. Uses Amazon Nova Canvas for image generation and a MemoryDB vector database to reuse images for visually similar items — costs drop as the player base grows.

See [architecture.md](docs/architecture.md) for the full diagram and system breakdown.

---

## Getting Started

### Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) or [Podman](https://podman.io/)
- AWS account with CLI credentials
- AWS Bedrock access to one or more of: Claude Sonnet 4, Claude Sonnet 3.7, Amazon Nova Pro

```sh
# Verify dependencies
./scripts/check-dependencies.sh

# Deploy Cognito (one-time setup)
./scripts/deploy-cognito.sh game-auth

# Build and start the full stack
podman compose build && podman compose up --watch --remove-orphans --timeout 0 --force-recreate

# Bootstrap DynamoDB tables (first run only)
podman exec server mkdir -p /app/server/iac
podman cp scripts/bootstrap-local-dynamodb.js server:/app/
podman cp server/iac/dynamodb.yml server:/app/server/iac/
podman exec server bun run /app/bootstrap-local-dynamodb.js
```

Full setup instructions: [docs/local-setup.md](docs/local-setup.md)

---

## Try It Yourself: Challenges

The repo includes a set of deliberate bugs and missing features designed for you to tackle with Kiro:

| Challenge | Description |
|-----------|-------------|
| **Weak home page** | Redesign the landing page — try "Apple product marketing", "Retro", or "Startup" styles |
| **Physics bug** | Items bounce wildly after tabbing out. Can the AI find and fix the root cause? |
| **Interactions bug** | The interact prompt sometimes appears on the wrong object. Debug it with AI. |
| **Sound system** | The game has no audio. Add one using royalty-free sounds. |
| **Email verification + password reset** | Implement Cognito email verification and wire up password reset end-to-end. |

See [CHALLENGE.md](docs/CHALLENGE.md) for details and tips.

---

## Developer Resources

| Document | Description |
|----------|-------------|
| [local-setup.md](docs/local-setup.md) | Full local development setup |
| [architecture.md](docs/architecture.md) | System architecture and data flow |
| [CHALLENGE.md](docs/CHALLENGE.md) | Hands-on exercises for exploring the codebase with Kiro |
| [ROADMAP.md](docs/ROADMAP.md) | Feature ideas waiting to be built |
| [appsec-overview.md](docs/appsec-overview.md) | Security model and connection overview |
| [server-messages.md](docs/server-messages.md) | WebSocket message type reference |
| [client-events.md](docs/client-events.md) | Internal client event reference |
| [remote-deploy.md](docs/remote-deploy.md) | Deploying to AWS (ECS Fargate + CloudFront) |
| [guiding-principles.md](docs/guiding-principles.md) | Design philosophy behind the project |

---

## Contributing

The core game loop is complete, but the [roadmap](docs/ROADMAP.md) has plenty of depth left to add — player trading, a battle system, daily crafting contests, and more. Contributions are welcome.

See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

## Security

See [CONTRIBUTING.md](CONTRIBUTING.md#security-issue-notifications) for security issue reporting.

## License

MIT-0 — see [LICENSE](LICENSE).
