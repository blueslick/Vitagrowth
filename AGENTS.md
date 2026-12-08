# SJI Hackathon

Use the current project brief for scope and the command centre for task IDs and ownership. Work only in your assigned files and ask the owner before editing outside them. Coordinate overlapping edits with the teammate responsible for the file.

Work in your own clone on `main`. Check `git status --short --branch` first. With a clean checkout on main, run `git pull --ff-only origin main` before starting. Use the main checkout in Paradev or VS Code. Preserve local changes and avoid creating branches or pull requests by default.

During active development, commit at least every 15 minutes. Run the checks relevant to your change and record what you tested. Stage only the paths or hunks for your task and inspect the staged diff before committing. Use the contributor's configured Git identity and include the task ID in the commit subject when assigned. Omit coding-agent co-author trailers. Check the first agent-made commit with `git log -1 --format=full` before pushing.

Before every push, run `git pull --rebase origin main` from a clean working tree, then run `npm run build` once the app has a build script. Stop if the build fails. Push normally to `origin/main`. If another teammate pushes first, repeat the sync and build checks before retrying. Coordinate conflicts with the file's owner. Never force-push main or discard another person's work.

Keep credentials and personal settings local. Use placeholder values in tracked environment examples.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
