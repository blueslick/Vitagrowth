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
| 8 | Same meal scanned five times | Valid replies, kcal spread at most 15% | Text input only, see below | Short description: pass. Long description: **fail**. Photo not run |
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

### Long-description retest

Run after the log was first pushed, because the T22 runs used only a short description. Live, `main` cbb118b plus the test log, 15 identical requests, Detailed with a regular portion. The text was: "a large plate of chicken rice with one roasted chicken thigh with the skin on, about one and a half cups of oily rice, sliced cucumber, two spoons of chilli sauce, a bowl of clear soup, a braised egg on the side and a glass of iced milo with condensed milk".

| Batch | Replies in order (kcal) | Valid | Spread of valid replies |
| --- | --- | --- | --- |
| 1 | failed, 1180, 1150, 1250, 1130 | 4 of 5 | 10.2% |
| 2 | failed, 1130, failed, 1130, failed, 1080, 1260, 1130, 1130, 1090 | 7 of 10 | 15.8% |
| All | | 11 of 15 | 15.6% |

Each failure was `{"error":"scan_failed"}` with HTTP 200, in under 2.5 s.

## Found for T27

Open at cbb118b (screen issues seen at 390 × 844):

| Issue | Steps | Actual | Owner |
| --- | --- | --- | --- |
| Long meal descriptions often fail | Send the long description above to `/api/meal-scan` | 4 of 15 returned `scan_failed`. Cause not known; check the Vercel function logs | Dan |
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

**Say this with it:** the fix is confirmed only for a short description. A later retest with a long one failed 4 of 15 times, so long descriptions are still an open bug. The app then offers manual entry. Do not say the problem is fully fixed.

### Long-description retest after the T06 fix

Live, `main` 570f926 (T06: retry once, refusal fallback, tolerant JSON). Same long text and `portion: regular` as above. Requests were sent one at a time with a short pause between them.

Before the fix, the same long text was sent 20 more times on `main` 443c193 (same day, same method):

| Run set | Valid | Failed | Failure timing | Valid kcal range | Spread |
| --- | --- | --- | --- | --- | --- |
| Before fix, 20 runs | 19 of 20 | 1 (run 11) | 2.0 s (valid replies 1.1–1.6 s) | 1050–1250 | 17.1% |

The single failure came back in 2.0 s, well under the 8 s timeout and far too fast for the 2,000-token cap to be the cause. The response body was `{"error":"scan_failed"}` with HTTP 200. The Vercel logs were not checked, so the exact path is unknown (API error, refusal, or a reply the parser rejected). The fix adds a retry and logs the path.

| Run set | Valid | Failed | Valid kcal range | Mean | Spread |
| --- | --- | --- | --- | --- | --- |
| After fix, long, 10 runs | 10 of 10 | 0 | 1110–1260 | 1182 | 12.7% |
| After fix, short "a plate of chicken rice with cucumber", 5 runs | 5 of 5 | 0 | 610–620 | 618 | 1.6% |

Totals for the long description since the bug was first reported: 5 failures in 35 runs (4 of 15 at cbb118b, 1 of 20 at 443c193). After the fix: 0 of 10.

**What this does and does not show:** 10 clean runs is a small sample. A failure rate near 1 in 20 would give no failures in 10 runs about 60% of the time, so this does not prove the fix. The spread also moved: the 19 valid replies before the fix spread 17.1%, which is over the 15% limit. The 10 after the fix spread 12.7%, but that is too few runs to call it fixed. The spread is not fixed by this change. `temperature` cannot be lowered on Sonnet 5.5 (non-default values are rejected), so the next step is a larger run at a higher effort setting, measured before it is adopted.

## Team testing at lunch

Reported by Abby on 2026-12-08: the team did a lot of testing at lunch and found no problems. Devices, steps, revision and counts were not recorded, so the case results above are unchanged.
