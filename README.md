# AGENTVAULT AI

> **Your coding agents. One shared memory.**

AGENTVAULT AI is a full-stack persistent shared memory workspace for AI coding agents powered by the official **Geniffy TypeScript SDK** and the **Gemini API**. It prevents coding agents from repeating failed solutions, forgetting architectural decisions, or losing context across development sessions.

## Features

- **Project Management & Isolation** — Create, edit, export, and delete projects. Each project is bound to its own isolated Geniffy space (`project_${projectId}`), and the project registry itself persists inside Geniffy (`agentvault_registry`).
- **Memory Vault** — Save and inspect structured memories across six categories: Successful Fix, Failed Solution, Architectural Decision, Coding Instruction, Project Configuration, and Session Summary. View both saved entries and Geniffy's distilled facts, plus exact verbatim source text (`mem.sources.text`).
- **Smart Memory Retrieval** — Search inside the active project space using Geniffy `contextFull`, `searchFull`, and optional `ask`. Returns grounded context, source attribution, exact recently saved passages, and explicitly states when no relevant memory exists.
- **Session Handoff ("Prepare Next Session")** — Retrieves project memories from Geniffy *first*, then generates a structured handoff brief (successful fixes, failed approaches to avoid, decisions, coding instructions, pending tasks) and a copyable prompt for a fresh coding agent.
- **Grounded AI Assistant** — Retrieves Geniffy context *before* calling Gemini (`gemini-helium` via `@google/genai` Interactions API) and separates facts stored in memory from newly generated suggestions.
- **Dashboard & Settings** — Real project/entry/fact counts from Geniffy, recent memory activity, live Geniffy monthly usage stats, and server-side integration status without exposing secret keys.

## Architecture

```
React + Tailwind CSS v4 (Vite)
        │  /api/*
        ▼
Express Server (server.ts)
   ├── server/geniffy.ts  ──▶ Official `geniffy` SDK (server-side only)
   │      ├── client.space("agentvault_registry")  -> /projects.json registry
   │      └── client.space("project_${projectId}") -> isolated project memory
   └── server/gemini.ts   ──▶ Official `@google/genai` SDK (Interactions API)
          └── gemini-helium for handoff synthesis & grounded Q&A
```

All API keys (`GENIFFY_API_KEY`, `GEMINI_API_KEY`) stay exclusively on the server and are never sent to the browser.

## Environment Variables

Copy `.env.example` or configure these variables in your environment (**Settings > Secrets** in Google AI Studio):

| Variable | Required | Description |
| --- | --- | --- |
| `GENIFFY_API_KEY` | Yes | Geniffy API key used by the official SDK for all persistent memory operations. |
| `GENIFFY_REGION` | Optional | Account region (`in` or `eu`). Defaults to `in`. |
| `GEMINI_API_KEY` | Recommended | Gemini API key used server-side for Session Handoff synthesis and the AI Assistant. |
| `APP_URL` | Optional | Public URL of the deployed application. |

## Local Development

```bash
npm install
npm run dev
```

The Express server mounts Vite middleware in development and serves on `http://localhost:3000`.

## Production Build

```bash
npm run build
npm start
```

## Geniffy Integration Details

All memory operations go through `server/geniffy.ts` using the official `geniffy` package (`^0.9.0`):

- **Save memory**: `mem.memories.add({ text, title, saidAt, labels })` followed by optional `mem.sources.wait(source.id)`.
- **List timeline & facts**: `mem.sources.list({ limit, labels })`, `mem.memories.list({ limit, labels })`, and `mem.sources.text(sourceId)`.
- **Retrieve context**: `mem.contextFull(query, { withSources: true })`, `mem.searchFull(query)`, and `mem.ask(query)`.
- **Session handoff**: `mem.briefingFull({ cue })` + `mem.contextFull(...)` + categorized verbatim source text retrieved *before* synthesis.
- **Project isolation & deletion**: Every read/write targets `client.space("project_" + projectId)`; deleting a project calls `client.forgetSpace("project_" + projectId)`.
- **Export**: `mem.export()` downloads the full memory space JSON.

No `localStorage` or mock data is used for project or memory storage. Only the user's UI preference for the last selected project ID is stored locally.

## Verifying Persistence & Isolation

1. Configure `GENIFFY_API_KEY` in **Settings > Secrets**.
2. Create **Test Project** under **My Projects**.
3. Open **Memory Vault**, save a **Successful Fix** describing the blank-screen routing fix.
4. Open **Search Memories** and query `"What was the solution to the blank screen problem?"` — verify Geniffy returns the saved memory and source title.
5. Refresh or close and reopen the app, return to **Test Project**, and search again to verify cloud persistence.
6. Create a second project and run the same search to verify isolated spaces never leak memories across projects.
