# 3. Use of AI Tools

This was built in 60 minutes by one developer directing **Claude Code (Claude Opus)** as an orchestrator. That one session ran **three AI agents in parallel** against a shared contract. The developer's own prompts are logged in [`prompt.md`](../prompt.md).

## How the AI was used, step by step
| Phase | What the AI did | Human decision |
|---|---|---|
| **1. Plan** | Plan mode. Checked the real environment before writing anything: Node 20.19, PostgreSQL 18 online, `btree_gist` and `citext` available, which ports were free, the latest package versions. Produced a written plan. | Chose JavaScript and a public guest booking page (asked as multiple-choice questions) |
| **2. Check the docs** | Used the **Context7** documentation tool to confirm current APIs instead of guessing: Express 5 async error handling, Next.js 16 `create-next-app` flags, the MUI `@mui/material-nextjs/v16-appRouter` export (confirmed against the installed package's export map), Playwright `channel: 'chrome'` | – |
| **3. Contract first** | Wrote [`API_CONTRACT.md`](API_CONTRACT.md): folder structure, endpoints, JSON shapes, status codes, exact UI labels and validation rules. This single source of truth let the agents work in parallel without coordinating. | Approved the plan |
| **4. Build in parallel** | Started 3 background agents at the same time, each owning separate files. A 4th agent was added later to build the restaurant-themed loader, while the frontend agent wired it into every page at the same time. | Asked for multi-agent work, Material UI, and a parallel testing agent |
| **5. Change direction mid-build** | Sent requirement changes to the running agents: access + refresh tokens; versioned migrations and seeder folders; ports 8090/3900; full field validation; sign-in and register on one `/home` page; a fixed 24-hour session. Each change went into the contract first, then to every agent. | Asked for all six changes during the build |
| **6. Verify** | The testing agent wrote tests **from the contract, not from the code**, so it doesn't just confirm what the code already does. It reports bugs and does not edit app code. | Reviewed the results |

## The agents
```mermaid
flowchart TB
  O[Orchestrator<br/>Claude Code main session<br/>plan · contract · migrations · docs · integration]
  BE[Backend agent<br/>Express routes, services,<br/>tokens, seeder, validation]
  FE[Frontend agent<br/>Next.js + MUI pages,<br/>components, client validation]
  QA[Testing agent<br/>supertest API suite +<br/>Playwright E2E smoke test]
  LD[Loader agent<br/>restaurant-themed<br/>loading animation]
  C[(docs/API_CONTRACT.md)]
  O --> C
  C --> BE & FE & QA & LD
  QA -. bug reports .-> O
  BE -. curl-checked report .-> O
  FE -. build/compile report .-> O
```

| Agent | Owned files | How it checked its own work |
|---|---|---|
| Orchestrator | `server/database/migrations/*`, `server/scripts/db-create.js`, `migrate.js`, root config, `docs/`, README | Ran the migrations against PostgreSQL; checked the running servers |
| Backend | `server/src/**`, seeder | curl-checked every endpoint on a temporary port, including 12 simultaneous bookings (exactly 1 succeeded) |
| Frontend | `client/app`, `components`, `lib`, `theme` | `next build` passed with all routes compiled |
| Testing | `server/tests/api.test.js`, `client/e2e/smoke.mjs` | Final run: **57/57 API tests, 6/6 E2E steps**, with no backend bugs found |
| Loader | `client/components/loader/` | Previewed every variant on a temporary page |

## Guardrails that kept the AI output trustworthy
- **"Do not guess":** library APIs were looked up (Context7, the installed `node_modules`), and environment facts were measured, not assumed.
- **File ownership:** no two agents edited the same file. All dependencies were installed up front, so no agent touched the lockfiles.
- **The tester never fixes app code.** It only reports, so a failing test cannot be quietly "fixed" by weakening the code under test.
- **The database is the final authority** for the most important rule (no overlaps), so even an AI-written bug in the API cannot cause a double booking.
