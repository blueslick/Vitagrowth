# Design (T05, Shaurya)

Based on the team "UI ideas" cheat sheet (team doc, UI ideas tab). Dark by default, light supported.
Look: near-black background, one big hero number, green / yellow / red readiness bands, small grey caps labels.

## Colours

| Token | Dark (default) | Light (`.light`) | Use |
|---|---|---|---|
| `--bg` | `#0B0D10` | `#F4F6F8` | Page |
| `--card` | `#15191E` | `#FFFFFF` | Cards, chips |
| `--line` | `#232A31` | `#E3E8ED` | Borders, empty ring track |
| `--text` | `#F2F5F7` | `#12161A` | Text |
| `--muted` | `#8A96A3` | `#5D6975` | Labels |
| `--good` | `#2EE59D` | `#0FA968` | High readiness, done, progress, Move |
| `--mid` | `#FFD23F` | `#D99A00` | Medium readiness |
| `--low` | `#FF5470` | `#E0344F` | Low readiness |
| `--info` | `#4CC9F0` | `#0B8FC0` | Sleep, Mind |
| `--hot` | `#FF6B2C` | `#E85A1C` | Streak, Eat |

Streak orange is shifted from the cheat sheet's Strava orange so the app has no other app's look.
Readiness bands: low = red, medium = yellow, high = green.

## Font

Inter. Weight 800 for hero numbers (readiness, kcal), 600 for labels, small grey caps for section labels (`.caps`).

## Character: Sprout

Original mascot: a small plant in a pot (`components/Sprout.tsx`).
- High: standing straight, smiling. Medium: leaves tilted. Low: droops but keeps its leaves.
- Streak 6+: grows an extra leaf.
Lives in the coach bubble and on the plan screen.

## Components (`components/`)

| Component | Props | Used on |
|---|---|---|
| `ScoreRing` | `score, readiness, label?, size?` | Home hero number |
| `StreakBar` | `streak, xp, level, sleepHours?` | Home chips + XP bar |
| `QuestCard` | `id, title, progress, target, unit, done?, highlight?, detail?, onClick?` | Home |
| `CalorieRing` | `eaten, target, size?` | Home, meal scan |
| `MoodPicker` | `value?, onChange` | Check-in |
| `CoachBubble` | `message, readiness?, streak?, loading?` | Home |
| `Sprout` | `readiness?, streak?, size?` | Coach bubble, plan screen |
| `ChoiceGroup` | `name, options, value, onChange, columns?` | Onboarding questions |
| `StepProgress` | `step, total` | Onboarding |
| `PlanSummary` | `plan, quests` | Onboarding, Your plan screen |

Import: `import { ScoreRing, QuestCard } from '@/components';`
Components take props and render. No store or API calls.

## Setup

The tokens live in `app/globals.css` (Shaurya's file). Dark is the default; add `className="light"` to `<html>` for light mode.
Old placeholder names (`--tx`, `--mu`, `--g`, `--y`, `--r`, `--b`) still work as aliases.

## Rules

- One main button per screen (`.btn-primary`).
- Big number first, details in small chips under it.
- No shadows or gradients. Rounded 14px cards, pill buttons.
