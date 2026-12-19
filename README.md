# AgentVault AI

> A shared, persistent memory system that helps AI coding agents remember previous decisions, successful solutions, failed fixes and project context across development sessions.

**Live demo:** [EDIT: https://your-demo-url.example]  
**Repository:** [EDIT: https://github.com/your-username/agentvault-ai]  
**Built for:** BUILDATHON, on and with Geniffy

---

## Status legend

| Tag | Meaning |
|---|---|
| **[Implemented]** | Working in the submitted build and demonstrated in the screenshots or demo |
| **[Planned]** | Not built yet; part of the roadmap only |

> Before submitting, change every item you did not finish from **[Implemented]** to **[Planned]**. Do not claim anything you cannot show in the demo.

---

## 1. Problem Statement

AI coding agents such as Cursor and Claude Code are stateless between sessions. Everything an agent learns while debugging, such as which fixes failed, which worked and why a decision was made, disappears when the IDE closes or the developer switches tools.

## 2. Problem Being Solved

A typical day with the problem:

1. A developer is building a web app in Cursor and hits a bug.
2. The agent tries three different fixes; two fail and one works.
3. The developer closes the IDE.
4. The next day they open a different agent, such as Claude Code.
5. The new agent knows nothing, so it repeats the same two failed fixes and re-asks for project context.

This wastes time and tokens, repeats mistakes and loses design decisions. Developers end up manually re-explaining their project every session.

## 3. Proposed Solution

**AgentVault AI** gives every project its own persistent memory vault, stored through **Geniffy** and shared across agents through **MCP (Model Context Protocol)**.

- When an agent solves a problem, the decision, error, failed attempts and working fix are saved to the project's vault.
- Before an agent answers or acts, AgentVault retrieves the relevant memories and passes them in as context.
- Because memory lives in Geniffy and not inside one tool, any MCP-capable agent can read and write the same memory.

## 4. Features

| # | Feature | What it does | Status |
|---|---|---|---|
| 1 | **Project Memory** | Separate memory spaces for different projects, so context never leaks between them | [Implemented] |
| 2 | **Memory Storage** | Save decisions, errors, successful fixes, failed fixes and project context | [Implemented] |
| 3 | **Smart Retrieval** | Retrieve the memories relevant to the current task before the agent responds | [Implemented] |
| 4 | **Agent Context** | Inject retrieved memories into the coding agent's prompt/context | [Implemented] |
| 5 | **Persistent Memory** | Close and reopen the app; saved memories remain accessible | [Implemented] |

**Planned (not part of the current build):**

- [Planned] Memory editing, correction and deletion from the UI
- [Planned] Automatic capture of memories from agent sessions without manual saving
- [Planned] Memory ranking by recency and success rate
- [Planned] Team-shared vaults with access control
- [Planned] Browser/IDE extension for one-click save

## 5. Technology Stack

> [EDIT: replace with what you actually used]

| Layer | Technology |
|---|---|
| Frontend | [EDIT: e.g. React + Vite / Next.js] |
| Backend | [EDIT: e.g. Node.js + Express] |
| Memory layer | **Geniffy** (via MCP) |
| Agent integration | Model Context Protocol (MCP) |
| Coding environment | Cursor, Claude Code |
| Hosting | [EDIT: e.g. Vercel / Render] |

## 6. Architecture

```
 Cursor / Claude Code  (MCP clients)
          |
          |  MCP  ->  https://api.geniffy.com/mcp
          v
 +------------------------+        +-------------------------+
 |   AgentVault AI app    | <----> |   Geniffy memory store  |
 |  - Project vaults      |        |  - Saved memories       |
 |  - Retrieve before act |        |  - Search / recall      |
 |  - Save after act      |        |  - Persistent storage   |
 +------------------------+        +-------------------------+
```

**Flow**

1. The developer selects or creates a **project vault**.
2. The agent sends a task or question.
3. AgentVault **retrieves** relevant memories from Geniffy for that project.
4. The memories are added to the agent's context and the agent responds.
5. The outcome (decision, error, fix or failed attempt) is **saved** back to Geniffy under the same project.
6. A later session, in any tool, repeats step 3 and starts with that history.

## 7. Geniffy Integration

AgentVault meets both Geniffy requirements.

### A. Built ON Geniffy (the application uses Geniffy as its memory layer)

| Requirement | How AgentVault satisfies it |
|---|---|
| Retrieve existing memories before responding or acting | Smart Retrieval queries Geniffy for the active project before each agent response |
| Save new memories from real interactions | Decisions, errors and fixes from actual sessions are written to Geniffy |
| Maintain separate memory spaces | Each project has its own vault; retrieval is scoped to one project |
| Demonstrate persistence across sessions | Memories survive closing and reopening the app and switching agents |

### B. Built WITH Geniffy (the development environment is connected to Geniffy)

The coding environment used to build this project was connected to Geniffy through MCP.

- **MCP endpoint:** `https://api.geniffy.com/mcp`
- **Evidence:** see `docs/screenshots/geniffy-mcp-connected.png` [EDIT: add screenshot or link a short video]
- **Setup used:** [EDIT: e.g. added as a custom connector in Claude / added to `mcp.json` in Cursor]

Example MCP config (adjust to your client and Geniffy's current docs):

```json
{
  "mcpServers": {
    "geniffy": {
      "url": "https://api.geniffy.com/mcp"
    }
  }
}
```

Geniffy MCP operations used: [EDIT: confirm against what you actually call, e.g. `remember` to save, `search` to retrieve, `list_memories` to browse a project's memories].

## 8. Installation

```bash
# 1. Clone
git clone [EDIT: repo URL]
cd agentvault-ai

# 2. Install dependencies
npm install          # [EDIT: or pip install -r requirements.txt]

# 3. Configure environment
cp .env.example .env
# fill in the values from section 9

# 4. Run
npm run dev          # [EDIT: your start command]
```

Then open `http://localhost:[EDIT: port]`.

**Connect your coding agent to Geniffy**

1. Open your agent's MCP / connector settings (Cursor: MCP settings; Claude: Settings, Connectors).
2. Add the server URL `https://api.geniffy.com/mcp`.
3. Complete Geniffy's sign-in or authorization step if prompted.
4. Confirm the Geniffy tools appear in the agent.

## 9. Environment Variables

> [EDIT: keep only the variables your code really reads]

| Variable | Required | Description |
|---|---|---|
| `GENIFFY_MCP_URL` | Yes | Geniffy MCP endpoint (`https://api.geniffy.com/mcp`) |
| `GENIFFY_AUTH_TOKEN` | [EDIT] | Credential for Geniffy, if your integration uses one |
| `PORT` | No | Local server port |
| `[EDIT]` | | Any other variable |

Never commit your real `.env`. Commit only `.env.example` with empty values.

## 10. Screenshots

| Screenshot | What it shows |
|---|---|
| `docs/screenshots/geniffy-mcp-connected.png` | Coding environment connected to Geniffy via MCP |
| `docs/screenshots/project-vaults.png` | Separate memory spaces per project |
| `docs/screenshots/save-memory.png` | Saving a decision / fix |
| `docs/screenshots/retrieval.png` | Memories retrieved before the agent responds |
| `docs/screenshots/persistence.png` | Memories still present after restart |

[EDIT: embed with `![Project vaults](docs/screenshots/project-vaults.png)`]

## 11. Live Demo

**URL:** [EDIT: https://your-demo-url.example]

**Suggested demo script (about 2 minutes):**

1. Create two projects to show separate vaults.
2. In Project A, save a bug, two failed fixes and the working fix.
3. Close and reopen the app to show persistence.
4. Open a second agent on Project A and show it retrieving the earlier fix.
5. Switch to Project B and show that A's memories do not appear.

## 12. Known Limitations

- [EDIT: be honest here, e.g. "memories are saved manually, not automatically"]
- [EDIT: e.g. "single user only"]

## License

[EDIT: MIT or as required by the BUILDATHON]
