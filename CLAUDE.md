# SJI Hackathon

Follow the team's git and commit rules in @AGENTS.md (task ID in every commit subject, pull --rebase and build before every push, never force-push main).

Read these two sources before planning or building anything. They are the source of truth for scope, owners and order of work.

- **Command centre (Google Sheet):** https://docs.google.com/spreadsheets/d/1vUGbr89dQk-JEY5tNcxzLD-2lQnnt3lLxvvYh1zBxuI/edit
  - `Today` tab: open tasks in build order (auto-updates, don't edit).
  - `Tasks` tab: every task (T01, T02, ...) with owner, dependencies and status. Update status here.
  - `Log` tab: one row per session: what changed, decisions made, what's still open.
- **Build spec (Claude Doc):** https://claude.ai/artifact/P54zdpbTD8XeW6F3Py5xPa
  - Scope, screens, data model, rule functions, Claude API routes, team lanes, timeline, test log, presentation.

## Team lanes (who owns which files)

| Owner | Track | Files |
|---|---|---|
| Dan | AI routes and logging screens | `app/api/*`, `app/log/*`, `lib/prompts.ts` |
| Keat | Shell, data, Home, live build | `lib/types.ts`, `lib/seed.ts`, `lib/store.ts`, `app/page.tsx`, `app/layout.tsx` |
| Abby | Rules engine and testing | `lib/rules/*`, `tests/*` |
| Shaurya | Design, components, check-in, onboarding | `components/*`, `app/checkin/*`, `app/onboarding/*`, `app/globals.css` |

Edit only the current person's folders. If a file outside them needs changing, say so and leave it for its owner.

## Working rules

- Everyone commits straight to `main`. Run `git pull --rebase` and `npm run build` before every push, because every push redeploys the live site.
- Code decides every number (calorie target, readiness, quests, XP, streak). Claude only reads meal photos and writes the coach's words, and every Claude call has a stored fallback.
- `ANTHROPIC_API_KEY` lives in Vercel env vars and is read only in server routes. Never commit it.
- After a session that changes task status or makes a decision, update the `Tasks` tab and add a row to the `Log` tab.
