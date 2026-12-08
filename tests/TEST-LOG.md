# T26 test log — Track C (Abby)

Run on 2026-12-08 at `main` cbb118b by Claude for Abby (first run at 25c4f5b). `npm test`: 48/48 pass. `npm run build`: passes.

- **Unit:** Node test runner.
- **Local:** production build with no `ANTHROPIC_API_KEY`, headless Chrome at 390 px, fresh browser storage for each case.
- **Live:** https://sji-hackathon.vercel.app, same browser setup. The deployed revision was not checked.

## Cases

| Case | Input | Expected | Actual | Result |
| --- | --- | --- | --- | --- |
| 1 | Female, 28, 165 cm, 70 kg, light, lose weight | 1,450 kcal, deficit | Matched (unit) | Pass |
| 2 | Male, 35, 180 cm, 85 kg, sedentary, lose weight | 1,650 kcal, deficit | Matched (unit) | Pass |
| 3 | Female, 45, 150 cm, 48 kg, sedentary, lose weight | Lifted to the 1,200 floor | Matched (unit) | Pass |
| 4 | Female, 16, 160 cm, 55 kg, moderate, lose weight | 2,050 kcal, habits | Matched (unit) | Pass |
| 5 | Mood 4, energy high, sleep 5 h | Low readiness: 10 min, 2 meals, check-in and breathing | "Light day" with those three quests (local) | Pass |
| 6 | Mood 4, energy ok, sleep 8 h | High readiness: 30 min, 3 meals, check-in | "Strong day" with those three quests (local) | Pass |
| 7 | Low day: check-in, then a 10-minute walk | 40 XP, Move complete, day counts for streak | XP 440 → 450 → 480, Move 10/10 (local) | Pass |
| 7, Home streak | Same run, then reload | 6, then 7, still 7 | 6 before and after check-in, 7 after walk, 7 after reload (local) | Pass |
| 8 | Same meal scanned five times | Valid replies, kcal spread at most 15% | Text input only, see below | Pass for text; photo not run |
| 9a | Picture of a keyboard | `not_food`, no meal logged | `{"error":"not_food"}`; meals 18 → 18 (live). The picture was a drawn keyboard, not a camera photo | Pass, with that limit |
| 9b | No API key: meal photo, morning coach, End day | Manual form works, fallback coach messages shown | `GET /api/coach` returned `keyConfigured: false`. Manual form saved 600 kcal (meals 18 → 19). High-day morning and evening messages matched `COACH_FALLBACKS` (local) | Pass |

## Case 8 — five-scan spread

Spread = (highest − lowest) / mean. These figures come from the T22 run recorded in the command centre (live, "a plate of chicken rice with cucumber"). They were not re-run for this log, and the individual replies were not saved.

| Track | Range (kcal) | Mean | Spread |
| --- | --- | --- | --- |
| Quick | 600–620 | 616 | 3.2% |
| Detailed (regular portion, ingredients) | 610–620 | 612 | 1.6% |

**For the slides, quote 1.6% for Detailed.** It used the same meal as Quick's 3.2%. Do not quote the earlier 7%, which came from different inputs.

A five-scan run on one real meal photo has not been done.

## Found for T27

Open at cbb118b, 390 × 844:

| Issue | Steps | Actual | Owner |
| --- | --- | --- | --- |
| Reset demo cannot be tapped on a phone | Open Home, scroll to the bottom | The Sprout chat button covers it. Reachable at 1280 × 800 | Dan (chat), Keat (Home) |
| End day is mostly covered until the chat tip is closed | Open Home, scroll to the bottom | The "Chat to your personal AI coach" tip covers the middle and right. Closing it with × frees the button | Dan |

Fixed: at 25c4f5b, `/progress` stayed on "Loading" after a reset, and a meal saved before onboarding was lost. At cbb118b, `/progress`, `/log/meal` and `/log/activity` all redirect to onboarding after a reset (dbbe02c).

`/api/chat` was not tested.

## Test to present: case 8

| Step | What happened |
| --- | --- |
| Problem | Live scans worked for simple meals, but some longer descriptions returned `scan_failed` |
| Cause | Sonnet 5.5 thinks by default, and the thinking used up the 300-token cap before any JSON |
| Change made | bca42ce: meal cap 300 → 2,000 and low effort |
| Retest | T22: 10 of 10 live runs returned valid results. Spread 3.2% Quick, 1.6% Detailed, against a 15% limit |

If asked: the 10 retest runs used one short meal description, not the longer ones that had failed.
