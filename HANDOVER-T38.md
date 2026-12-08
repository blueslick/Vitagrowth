# HANDOVER T38: meal screen text wrapping and loading photo crop

For: Shaurya (design, components, check-in, onboarding). From: Dan's Claude worker.
Branch: `t38-meal-fixes` (based on main `ddd809a`). No code was changed; only this file.

## Goal (plain words)
Two fixes on `/log/meal`, allowed during the freeze, pushed to main when done.
1. Dan says some text is "not wrapping underneath". At 390x844 and 360 wide, check every state (input with Quick and Detailed, loading, estimate with a long meal name, not_food, manual). Anything that runs off, is cut off, overflows its card, or sits beside something instead of wrapping to the next line must wrap or stack. Take before/after screenshots.
2. While a scan is loading, the uploaded photo is cropped. Show the whole photo (contain, sensible max height, neutral background) and keep the spinner visible. Check the result screen's photo hero too.

## What I found (read only, nothing tested in a browser yet)
All in `app/log/meal/page.tsx` (markup only; state lives in `app/log/_logic/meal-scan.ts`, which should not need edits).
- Loading/input photo tile, line 84: `aspect-[4/3] ... overflow-hidden`, and the `<img>` on line 97 is `h-full w-full object-cover`. That is the crop. The spinner overlay is lines 106-111.
- Result photo hero, lines 217-219: also `aspect-[4/3]` + `object-cover` (full-bleed `-mx-4`). Same crop.
- Meal name, lines 235-239: a single-line `<input>` at 24px. A long name like "Hainanese chicken rice with braised egg, achar and chilli" cannot wrap in an input, so it scrolls sideways. Likely change to an auto-growing `<textarea rows={1}>` with `break-words`, keeping `aria-label="Meal name"` and the `updateDraft('name', ...)` handler.
- Calories card, lines 242-270: `flex items-center gap-4` with a `min-w-0 flex-1` text column and a 104px `CalorieRing`. At 360 wide the "left today after this" line and the 44px number may be tight; consider `flex-wrap` or stacking the ring below.
- Macro tiles, line 276: `grid grid-cols-3 gap-3`; each tile has label + `<input>` + "g". Check 3-digit values at 360 wide.
- Portion buttons, line 150: three `flex-1` pills; check no label clips at 360.
- Manual form (line 322+) and the not_food card: short copy, probably fine, but screenshot them.
- Use existing tokens only (`--card`, `--line`, `--bg`, `--muted`); `app/globals.css` is read only. For the photo background use `bg-[var(--bg)]` or `bg-[var(--card)]`.

## Gotchas
- T06 added a retry on failed scans and tolerant JSON parsing (`app/log/_logic/meal-api.ts`, `app/api/meal-scan`). Do not touch them. Scan replies can take a while, so the loading state is visible for real.
- `USE_LOCAL_STUB = false` in `meal-api.ts`. `ANTHROPIC_API_KEY` is not available locally. Test states with Playwright `page.route('**/api/meal-scan', ...)`: delay the response for loading, return `{name, kcal, protein_g, carbs_g, fat_g}` for estimate, `{error:'not_food'}` for not_food, and a 500 or `{error:'manual'}` for manual. Do not edit code to stub.
- `useRequireProfile` redirects to onboarding when there is no profile. App state is in `localStorage` key `fitness-coach-v1`; `lib/seed.ts` `makeSeed()` builds the demo state (check it includes a profile; if not, finish onboarding once in the browser).
- Photo upload in tests: `setInputFiles` on the hidden file input (`sr-only`). Try a portrait and a landscape image.
- Code decides every number; Claude only writes words, and every Claude call keeps a fallback. This task is layout only.
- Freeze rule: fixes are allowed. Files you may change: `app/log/meal/page.tsx` (and `meal-scan.ts` only if strictly needed). This file is in Dan's lane (`app/log/*`), so confirm with Dan that you are taking it over.
- Environment: when I stopped, `node_modules/next/package.json` did not exist in this worktree (274 top-level entries in node_modules). Run `npm ci` first. AGENTS.md says this Next version has breaking changes and points to `node_modules/next/dist/docs/`; I could not read it for that reason. This task is plain Tailwind classes, so it should not matter.
- Playwright browsers are cached at `~/Library/Caches/ms-playwright` (chromium 1148/1194/1255), but the `playwright` package is not in the repo; use `npx playwright` or install it outside the repo.
- Do not edit the Google Sheet; the coordinator does that.

## Plan
1. `git fetch`, `npm ci`, `npm run dev`; make sure a profile exists; open `/log/meal` at 390x844 and 360x800.
2. Take "before" screenshots: input quick, input detailed, loading (delayed route, tall photo), estimate with the long name, not_food, manual. Also 1280 wide.
3. Photo fixes: on the tile (line 84) and the hero (line 217) use `object-contain`, a neutral background and a max height (for example `max-h-[60vh]`; drop or relax `aspect-[4/3]`). Keep the spinner overlay centred over the image.
4. Wrap fixes: meal name to a wrapping field; add `min-w-0` and `break-words` / `[overflow-wrap:anywhere]` on text beside the ring and tiles; let the calories card stack on narrow widths; confirm no sideways scroll (`document.documentElement.scrollWidth <= innerWidth`).
5. Take "after" screenshots for the same states at 390, 360 and 1280.
6. Run the checks below, commit with a `T38:` subject, `git pull --rebase origin main`, `npm run build`, then `git push origin HEAD:main`. Never force-push main; no co-author trailers; stage only your files.

## Acceptance checks
`npx tsc --noEmit`, `npm test`, `npm run lint` (no new errors), `npm run build`, headless screenshots at 390 and 1280 (and 360). No horizontal overflow. Whole photo visible while loading and on the result screen, spinner still visible.

## Open questions
- Meal name: multi-line textarea (my suggestion), or one line with the label wrapped above?
- Portrait photos: let the box grow tall, or cap at about 60% of screen height?

## Original brief
Task T38 (SJI Hackathon / Vitagrowth): two fixes on the meal screen, pushed to main (fixes are allowed during the freeze; push with git push origin HEAD:main after the pull --rebase and build).
Read CLAUDE.md and AGENTS.md first and follow the git rules exactly: task ID in every commit subject, git pull --rebase and npm run build before every push, never force-push main, no co-author trailers, stage only your files. Several teammates and other Claude sessions push to main often: always fetch first, and re-run checks after every rebase. Do not edit the Google Sheet; the coordinator does that.
Rule from the build spec: code decides every number (targets, portions, totals, XP). Claude only reads meal photos/text and writes words. Every Claude call keeps a stored or manual fallback. ANTHROPIC_API_KEY is only read in server routes and is not available locally; it is set on Vercel for Production and Preview.

1) Text layout: Dan reports text that is "not wrapping underneath" on the meal screen. At 390x844 (and 360 wide), go through every state of /log/meal (input with Quick and Detailed, loading, estimate with a long meal name such as "Hainanese chicken rice with braised egg, achar and chilli", not_food, manual) and find text that runs off, is truncated, overflows its card, or sits beside something when it should wrap onto the next line. Fix it so long text wraps under (flex-wrap, min-width: 0, overflow-wrap: anywhere, stacking on narrow screens). Take before/after screenshots.
2) The loading box crops the uploaded photo: while a scan is loading, the photo preview is cut off. Show the whole photo (e.g. object-fit: contain with a sensible max height and a neutral background), keeping the loading indicator visible. Check the result screen's photo hero too.
Files you may change: app/log/meal/page.tsx, and app/log/_logic/meal-scan.ts only if strictly needed. Use the existing theme tokens in app/globals.css (read only). To test the loading state locally without a key, you can delay or stub the fetch in the browser (e.g. Playwright route interception), not in code.
Checks: npx tsc --noEmit, npm test, npm run lint (no new errors), npm run build, headless browser screenshots at 390 and 1280. Commit subject starts with "T38:".
