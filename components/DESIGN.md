# Design (T05, Shaurya)

Light by default, with a forest-green dark mode (toggle in the nav bar). Friendly health-app look:
warm cream background with soft sage and clay shapes, floating white cards, icon circles, pill buttons.

## Colours

The values live in `app/globals.css`; `components/theme.ts` has hex copies for slides.

| Token | Light (default) | Dark (`.dark`) | Use |
|---|---|---|---|
| `--bg` | `#FAF7F2` | `#19251F` | Page |
| `--card` | `#FFFFFF` | `#24332B` | Cards, chips |
| `--line` | `#E9E5DB` | `#3A4C42` | Borders, empty ring track |
| `--text` | `#1F2B22` | `#F3F1EA` | Text |
| `--muted` | `#5C685E` | `#ADBDB1` | Labels |
| `--good` | `#4C7043` | `#9CCB8B` | High readiness, done, progress, Move |
| `--mid` | `#9C6D0F` | `#F0C468` | Medium readiness |
| `--low` | `#BC4254` | `#F2909C` | Low readiness |
| `--info` | `#3A6F92` | `#8CC4E4` | Sleep, Mind |
| `--hot` | `#AD5A3E` | `#EBA085` | Streak, Eat |

## Font

Nunito. Weight 900/800 for hero numbers and buttons, 600 for body labels, small caps for section labels (`.caps`).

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
| `QuestCard` | `id, title, progress, target, unit, done?, highlight?, detail?, onClick?, showBar?` | Home (bars on); Onboarding plan screen via `PlanSummary` (`showBar={false}`) |
| `CalorieRing` | `eaten, target, size?` | Home, meal scan |
| `MoodPicker` | `value?, onChange` | Check-in |
| `CoachBubble` | `message, readiness?, streak?, loading?` | Home |
| `Sprout` | `readiness?, streak?, size?` | Coach bubble, plan screen |
| `ChoiceGroup` | `name, options, value, onChange, columns?` | Onboarding questions |
| `StepProgress` | `step, total` | Onboarding |
| `PlanSummary` | `plan, quests, kgLost` | Onboarding, Your plan screen (`kgLost` from `expectedKgLost` in lib/rules) |

Import: `import { ScoreRing, QuestCard } from '@/components';`
Components take props and render. No store or API calls.

## Setup

The tokens live in `app/globals.css` (Shaurya's file). Light is the default; `.dark` on `<html>` switches to dark.
Old placeholder names (`--tx`, `--mu`, `--g`, `--y`, `--r`, `--b`) still work as aliases.

## Rules

- One main button per screen (`.btn-primary`).
- Big number first, details in small chips under it.
- Rounded 20px cards with a soft shadow, pill buttons. Decoration is limited to the two background shapes.
