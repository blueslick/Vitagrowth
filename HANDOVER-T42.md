# HANDOVER T42: Adaptive plan (for Abby: rules engine and tests)

Branch: `t42-adaptive-plan` (off main at `ddd809a`). **No feature code was written.** Only this file is committed. Do the work on this branch, never on main (feature freeze).

## Goal (plain words)
The plan should adjust as logs come in, and the app should show why. Once per completed plan week (day 7, 14, 21...) a pure function looks at the last 7 days of logs and may nudge the plan. Code decides every number. Claude may only be told the reason text and mention it. Every Claude call keeps its stored fallback.

## What I read (no changes made)
- `lib/types.ts:16` `Plan` = mode, calorieTarget, sleepTargetHours, startDate, days. `AppState` (line 48) = profile, plan, log. Add new fields as **optional** so old saved data still loads.
- `lib/store.ts:26` `StoredState = AppState & { ended? }`. Storage key `fitness-coach-v1`. `setState(patch)` (line 73) merges and notifies. `resetDemo()` (line 94) writes null, `loadDemo()` (line 100) writes the seed. A new history field lives in state, so resetting state clears it.
- `lib/store.ts:152` `questsOn` calls `getQuests(readiness ?? 'medium', state.plan)`. Used by Home, WeekStrip, `app/progress/month.ts:44`, SproutChat, `getProgress`. `app/checkin/page.tsx:54` and `app/onboarding/page.tsx:122` call `getQuests` directly.
- `lib/rules/quests.ts:11` `getQuests(readiness, _plan)`: the `_plan` param is unused. Base move minutes are the `TARGETS` table: high 30, medium 20, low 10. Meals 3/3/2.
- `lib/rules/plan.ts`: `calcPlan`, `maintenanceKcal` (reuse for the "never above maintenance minus 250" cap). Deficit is 500, floors 1200 female / 1500 male. `lib/rules/projection.ts` `expectedKgLost` uses the real deficit, so a raised target correctly lowers the kg estimate.
- `lib/rules/index.ts`: add the new export here. Rule files import siblings with the `.ts` extension (tests run under `node --test`, no bundler).
- `lib/rules/score.ts` `scoreDay(entries, quests)` gives questsDone per day. Use it to count "move quest met" per day.
- `app/page.tsx:35-` Home. `useAppState()` plus `useEffect`. A natural hook point for "apply once on Home load". `askCoach` calls at lines 56 and 91 send `{profile, readiness, quests, recentLog}`.
- `app/api/coach/route.ts:92` POST, with `fallback()` at line 103. `app/api/chat/route.ts:42`. Both build prompts server side (`lib/prompts.ts`, `app/api/chat/prompt.ts`). To mention a change, add an optional text field to the request body and one line to the prompt. It must not set numbers.
- `app/progress/page.tsx:124` reads `state.plan` (calorie and sleep targets); `MonthPlan.tsx` is the monthly plan. `components/PlanSummary.tsx` (72 lines) is used by onboarding. Show the change card on Progress (and/or Home), not in onboarding.
- Theme: use `components/theme.ts` tokens (`theme.card`, `theme.line`, `theme.muted`, `theme.good`, `theme.info`). Never hard-code hex. Light and dark both exist in `app/globals.css`.

## Gotchas
- **Seed check (important):** Maya's seed (`lib/seed.ts`) has 6 past days, plan start = today-6, so day 7 is today. Move quest (20 min, medium) met on 4 of 6 days. Calories are 1370/1270/1340, all under 1450. Sleep averages ~7.2 vs target 7. So **the seed triggers no change**, and the card won't appear in the demo. Decide: leave the seed alone (note it in the spec), or add a demo-only way to show a sample change. Only 6 days of data exist, so "6-7 of 7" can't be reached from the seed.
- Idempotence: store `adaptedThrough` (date of the last run) on the plan or state, and skip if already done for that week.
- Meal logging retries once and parses Claude replies with stray braces (T06, `app/log/_logic/meal-scan.ts`, `app/api/meal-scan/route.ts`). Do not touch it. Not needed for T42.
- Do not edit the Google Sheet; the coordinator does that. No co-author trailers. Commit subjects start with `T42:`.
- `AGENTS.md` says this Next.js (16.5.1) has breaking changes: read the relevant guide in `node_modules/next/dist/docs/` before changing any `app/` file.
- Cross-lane: `lib/types.ts` and `lib/store.ts` are Keat's; Dan approved minimal, backward-compatible edits on this branch only.

## Plan
1. `lib/types.ts`: optional `Plan.moveBaseMinutes?: number`, optional `Plan.adaptedThrough?: string` (date), and `AppState.planChanges?: PlanChange[]` (`{ date, field, from, to, reason }`).
2. `lib/rules/quests.ts`: if `plan.moveBaseMinutes` is set, use it as the medium base, with high = base+10 and low = 10 (keep the current 30/20/10 when unset).
3. New `lib/rules/adapt.ts`: `adaptPlan(profile, plan, log, today) -> { plan, changes }`. Only runs when a full week has passed since `adaptedThrough`/`startDate`. Needs 4+ logged days in the week. Rules: move base +5 (cap 45) if met 6-7 of 7, -5 (floor 10) if met 2 or fewer; calorie target (deficit only) +100 if within target on 2 or fewer logged days, capped at maintenance-250 and never below the original `calcPlan` target; sleep: skip unless it adds value. Habits and maintain: calories unchanged.
4. `lib/rules/index.ts`: export it. `tests/adapt.test.ts`: every rule, each bound, idempotence, too little data, habits mode, plus a `getQuests` test for the new base.
5. `lib/store.ts`: `applyAdaptation()` that calls `adaptPlan`, saves plan plus the last ~10 changes through `setState`, no-op if no changes. Call it once from a Home `useEffect`.
6. UI: one small card "Plan updated this week: move quest 20 -> 25 min because you hit it 6 of 7 days" on Progress (and Home if room). Check at 390 px, light and dark.
7. Coach: pass the latest change reason as optional text in the morning request and add one prompt line. Keep the stored fallback.

## Acceptance checks
`npx tsc --noEmit`, `npm test` (existing and new all pass), `npm run lint`, `npm run build`. Headless browser at 390 px showing the card. At most one live coach call on the Vercel preview (key is only on Vercel; max 12 Claude calls in total). Before pushing: `git pull --rebase origin main`, rebuild. Push the branch only: `git push -u origin HEAD`. Find the preview URL via `gh api repos/{owner}/{repo}/deployments` for the branch ref.

## Open questions
- Should the demo show a change card at all, given the seed triggers nothing? (Options: leave it, tweak the seed, or add a demo-only trigger.)
- Sleep rule: build it or skip it? (Brief says skip if it adds no value; I would skip.)
- Where does the card live: Progress only, or Home too?
- Is "day 7" counted from `plan.startDate` (Maya is on day 7 today)?

## Original brief
Task T42 (SJI Hackathon / Vitagrowth): Adaptive plan. The plan should adjust over its course as logs come in, with the reason shown. Branch t42-adaptive-plan. New feature during the feature freeze: own branch, not main; rebase on origin/main before the final push; push with `git push -u origin HEAD`. Rule: code decides every number; Claude only reads meal photos/text and writes words; every Claude call keeps a stored or manual fallback; `ANTHROPIC_API_KEY` is only read in server routes (not local; set on Vercel Production and Preview). Cross-lane: touches Abby's `lib/rules/*` and `tests/*`, Keat's `lib/store.ts` and `lib/types.ts`; Dan approved on the branch only; keep edits minimal and backward compatible (existing saved browser data must still load).
Design: new pure `lib/rules/adapt.ts` `adaptPlan(profile, plan, log, today) -> { plan, changes: [{ field, from, to, reason }] }`, once per completed plan week (day 7, 14, 21...) from the last 7 days of logs, idempotent. Rules: (1) move quest base minutes, optional Plan field, +5 (cap 45) if met 6-7 of 7 days, -5 (floor 10) if met 2 or fewer, `getQuests` uses it; (2) sleep target: gentler step if average sleep is over 1 h under target, stays within 7-9 (under-18 stays 8), skip if no value; (3) calorie target, deficit mode only: if within target on 2 or fewer logged days, +100, never above maintenance-250, never below the original `calcPlan` target; habits and maintain unchanged. Need 4+ logged days. Tests in `tests/adapt.test.ts`. Store applies it on Home load once per week, saves the plan and a short change history; Reset demo clears it. One small card on Your plan / Progress. The coach (and chat) may receive the reason as text but must not set numbers. Check what Maya's seed triggers. Checks: tsc, npm test, lint, build, 390 px headless screenshot, at most one coach call on the preview (12 Claude calls max). Commit subjects start with "T42:".
