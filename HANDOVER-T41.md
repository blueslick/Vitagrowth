# T41 handover for Keat: Shared dishes mode

Branch: `t41-shared-dishes` (off main at ddd809a). No feature code written, only reading. Feature freeze is on, so work on this branch, never main.

## Goal (plain words)
Meals where food is not on one plate (several dishes shared at a table). On `/log/meal` add a clear "Shared dishes" link that opens a new screen `/log/meal/shared`.
- User adds 1 to 4 photos (reuse the photo reader and size limits) and an optional note ("4 people sharing"). Tap Analyse.
- New route `app/api/meal-dishes/route.ts` asks Claude for each distinct dish, estimated for the WHOLE dish (name, kcal, protein, carbs, fat, confidence), plus number of people if visible or given. Strict validation. `not_food` and failure must return something the UI can show. On failure the user can add dishes by hand (name + kcal).
- CODE (not Claude) recommends the user's portion of each dish, in a pure function `app/log/_logic/shared-dishes.ts`, with tests in `tests/shared-dishes.test.ts` (Dan approved one new test file in Abby's folder).
- Screen shows each dish with its portion (1/4, 1/2 ...), -/+ quarter steps, kcal/macros for that portion, and totals. Changing a portion recalculates at once. "Recalculate" resets to the recommendation. Confirm saves ONE Meal and returns Home.
- Do NOT change `lib/types.ts`. Save one `Meal`: name lists dishes with portions, totals in kcal/macros, `source: 'photo'`, `edited` true if the user changed anything.

Portion rule: equal share (1/people, people defaults to 2), then scale all shares so this meal takes at most about 40% of today's remaining calories (`plan.calorieTarget` minus kcal logged today). Never below 0.1 or above 1 dish, rounded to quarters. Explain the rule in one sentence on screen.

## What I already read
- `app/api/meal-scan/route.ts`: pattern to copy. 4,000,000 char image cap (line 18), 500 char text cap, `parseImage`, two attempts inside one `CLAUDE_TIMEOUT_MS` budget (lines 59-79), retry only if 3000 ms left, `refusalFallback: true`, `maxTokens: 2000`. Failure returns `{error:'scan_failed'}` with status 200; bad body returns 400 `bad_request`.
- `app/api/_lib/claude.ts`: `callClaude({model, system, content, maxTokens, timeoutMs, refusalFallback})` returns text or null. `content` can hold several image blocks. No API key locally, so the real route only works on Vercel.
- `lib/prompts.ts`: `MEAL_MODEL` = Sonnet 5.5, `CLAUDE_TIMEOUT_MS` = 8000. Append a new prompt and a `parseDishesReply`; do not edit the existing ones. T06 gotcha: `findMealObject` (lines 43-59) tries first `{` to last `}` and then every other brace pair, so stray braces in the reply do not fail it. Do the same for the dishes JSON. Existing checks: finite numbers >= 0, kcal < 2500, non-empty name, confidence defaults to `low`, values rounded.
- 8 s for several photos may be tight. Watch the timeout on the preview.
- `app/log/_logic/photo.ts`: `readPhoto(file)` gives `{previewUrl, imageBase64}`, max edge 1024 px. Vercel body limit is 4.5 MB, so cap the combined size of all photos.
- `app/log/_logic/meal-api.ts`: client fetch pattern (throws on non-OK, optional local stub flag). Make a similar `dishes-api.ts`.
- `app/log/_logic/meal-scan.ts`: hook pattern. `useRequireProfile()`, `saveLogEntry({id: newEntryId(), date: todayStr(), type:'meal', data})`, then `router.push('/')`. Limits in `limits.ts`: `MAX_MEAL_KCAL` 2500, `MAX_MACRO_G` 500, `MAX_NAME_LENGTH` 80, `parseWhole`.
- `app/log/meal/page.tsx`: markup only. Add the link near "Enter manually" (about lines 187-194). Style strings (`card`, `caps`, `field`, `error`) are local; copy them.
- `lib/store.ts`: read only. `useAppState()`, `entriesOn(state, todayStr())`; eaten today is the sum of meal kcal (as in meal page lines 67-69) or `getProgress(state).kcalToday`.
- Design: `components/DESIGN.md`, tokens in `app/globals.css` (`--bg --card --line --text --muted --good --mid --low --info --hot`, `.btn-primary`). One main button per screen. `CalorieRing` can show the day after this meal.
- Next.js is 16.5.1 with breaking changes. AGENTS.md says read `node_modules/next/dist/docs/` first. I did not get to it.
- Not read yet: `tests/*.test.ts` style (run by `node --test`), `lib/rules/*`, `app/globals.css`.

## Plan
1. Read one existing test and the Next docs for route handlers.
2. Tests first, then `shared-dishes.ts` (`recommendPortions`, `scaleDish`, `totals`, `formatPortion`). Cover equal share, 40% cap, remaining at or below 0, floor 0.1, ceiling 1, quarter rounding, people unknown, one dish.
3. Append dishes prompt and `parseDishesReply` to `lib/prompts.ts` (up to about 8 dishes, per-dish kcal under 2500, people 1-20 or null, `is_food:false` gives `not_food`).
4. Write `app/api/meal-dishes/route.ts` copying meal-scan (up to 4 images, note up to 500 chars).
5. Write `dishes-api.ts`, a `useSharedDishes` hook and `app/log/meal/shared/page.tsx` (photos, note, Analyse, dish list with -/+, totals, Recalculate, manual add, Confirm).
6. Add the "Shared dishes" link in `app/log/meal/page.tsx`.
7. Commit small and often, each subject starting `T41:`.

## Acceptance checks
`npx tsc --noEmit`, `npm test`, `npm run lint`, `npm run build`. Headless local run at 390 px with `/api/meal-dishes` stubbed (success, not_food, failure then manual add). Before the final push: `git pull --rebase origin main`, rerun checks, `git push -u origin HEAD` (never main). Find the Vercel preview (`gh api repos/{owner}/{repo}/deployments`, filter by branch, then statuses `environment_url`). One real scan there, for example "a table with sambal kangkong, sweet and sour pork, steamed fish and 4 bowls of rice", 12 Claude calls at most. Screenshots at 390 px. Do not edit the Google Sheet.

## Open questions
- Floor 0.1 versus quarter rounding: suggest clamp to [0.1, 1] first, round to nearest 0.25, minimum 0.25 so no dish shows 0.
- Remaining calories at or below 0: use 0.25 per dish and say so on screen?
- Meal name over 80 characters with many dishes: shorten, or "N shared dishes: ...". Needs a decision.
- Total above `MAX_MEAL_KCAL` 2500 only happens with an unusual 6+ dish table; cap or reject?

## Original brief
Task T41 (SJI Hackathon / Vitagrowth): Shared dishes mode for meals where not everything is on one plate (e.g. several dishes shared at a table). Branch t41-shared-dishes. Follow CLAUDE.md and AGENTS.md git rules: task ID in every commit subject, git pull --rebase and npm run build before every push, never force-push main, no co-author trailers, stage only your files. Fetch first, re-run checks after every rebase. Do not edit the Google Sheet. Code decides every number. Claude only reads meal photos/text and writes words. Every Claude call keeps a stored or manual fallback. ANTHROPIC_API_KEY is read only in server routes, not available locally, set on Vercel for Production and Preview. NEW FEATURE during the feature freeze: work on the branch, not main. Rebase on origin/main, push with git push -u origin HEAD, find the Vercel preview URL. At most 12 Claude calls in live testing.

Read first: app/api/meal-scan/route.ts, app/api/_lib/claude.ts, lib/prompts.ts, app/log/_logic/*, app/log/meal/page.tsx, lib/store.ts, lib/types.ts, components/DESIGN.md. Do NOT change lib/types.ts; save one Meal entry (name lists the dishes with portions, totals in kcal/macros, source 'photo').

Flow: on /log/meal add a clear "Shared dishes" option opening /log/meal/shared. User adds 1 to 4 photos (reuse the existing photo reader and limits) and an optional note. Analyse calls new route app/api/meal-dishes/route.ts (new prompt constant appended to lib/prompts.ts, same model, timeout and fallback pattern as meal-scan): Claude lists each distinct dish with a whole-dish estimate (name, kcal, protein, carbs, fat, confidence) plus number of people if visible or given. Validate strictly; not_food and failure return something the UI can show; on failure the user can add dishes manually (name + kcal). Code recommends the portions: pure function in app/log/_logic/shared-dishes.ts with tests in tests/shared-dishes.test.ts. Inputs: dishes, people (default 2), today's remaining calories from plan and log (lib/store, read only). Rule: equal share (1/people), scaled so this meal takes at most about 40% of remaining calories (never below 0.1 or above 1 dish), rounded to quarter portions; explain it in one sentence on screen. Screen shows each dish with its portion (-/+ quarter steps or chips), kcal/macros, totals; changes recalculate immediately; Recalculate restores the recommendation; Confirm saves one meal and returns Home. Phone-first (390 px), theme tokens, existing components where they fit. Touch app/log/meal/page.tsx only for the entry point. Checks: npx tsc --noEmit, npm test, npm run lint, npm run build; local headless run with the route stubbed; one real multi-dish scan on the Vercel preview with screenshots at 390 px. Commit subjects start with "T41:".
