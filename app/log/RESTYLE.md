# Restyling the log screens (for Shaurya)

The meal scan (`/log/meal`) and activity form (`/log/activity`) were built with plain Tailwind and no custom colours or fonts, so you can restyle them freely.

## What you can change

You have Dan's OK to edit these two files for styling:

- `app/log/meal/page.tsx`
- `app/log/activity/page.tsx`

They are markup only: change classNames, layout and wording, and swap in your components however you like.

## What to leave alone

`app/log/_logic/*` holds all state, API calls and store writes. Don't edit it. Each page gets everything from one hook: `useMealScan()` in the meal page and `useActivityForm()` in the activity page. As long as the page still calls the same hook and wires the same values and handlers to its inputs and buttons, nothing breaks.

## Where your components go

| Your component | Where | Notes |
|---|---|---|
| Calorie ring | `app/log/meal/page.tsx`, the line marked `SHAURYA SWAP` in the estimate card | Keep the kcal input (the estimate is editable); show the ring beside it with the same value. |
| Streak bar, quest card, mood picker, coach bubble | Not on these screens | They belong on Home and the check-in screen. |

The Type and Effort rows on the activity form are plain choice buttons. Restyle them as chips if you have a chip style; they're not a mood picker. The meal screen's Quick/Detailed toggle and Portion chips are plain `aria-pressed` buttons too, so they can be restyled as chips.

## Check before pushing

Run `npm run build`. Then open `/log/meal`, type "chicken rice", confirm, and check you land back on Home. Open `/log/activity`, log a 10-minute walk, and check the same.
