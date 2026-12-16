# AGENTS.md

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues on `trinhdinhtai/flumii` (via the `gh` CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

### Branch per ticket

Before starting work on any ticket, create a new branch from an up-to-date `main`. Never commit ticket work directly on `main`. Name it `<type>/<issue#>-<short-slug>`; drop the number when there is no issue. Work lands on `main` through a pull request.

### Small commits

Commit ticket work as several small commits, one per logical step, so each can be reviewed on its own. Never put a whole ticket in one commit. Put new dependencies in their own `build:` commit. Every commit must stand alone: typecheck, lint and its tests pass. Fold review fixes into the commit they fix while the branch is unpushed; after that, add a small `fix:` commit.

### Merge

A PR merges only once every check on it is green. Auto-merge waits only for the checks that branch protection on `main` marks required, so first compare the PR's checks (`gh pr checks`) with the required ones:

- Every check is required: right after opening the PR, enable GitHub auto-merge on it (merge commit, not squash) while checks are still running.
- Some check is not required, or the checks have already finished: wait for every check, then merge it yourself (`gh pr merge --merge`).

Never merge a PR with a failing check. When you add a new CI check, mark it required on `main` in the same change, or tell the user to.

## UI

- Build UI with shadcn/ui components (`components.json`, base-ui). When a component is missing from `src/components/ui`, add it with `pnpm exec shadcn add <name>` in its own `build:` commit; never fall back to native form controls like `<select>`.
- Every dialog becomes a drawer from the bottom on phones and upright tablets: pick `Drawer` (with `showSwipeHandle`) over `Dialog` with `useTouchLayout()` from `@/hooks/use-touch-layout`, as `src/components/learn-mode-dialog.tsx` does. Never ship a `Dialog` alone.
- Hover hints use the shadcn `Tooltip`, never the native `title` attribute, which shows late, unstyled and not at all on touch.
- Everything a person sees is Vietnamese: text, error messages, aria-labels and URL paths (unaccented slugs such as `/hoc/bo-tu`). Glossary terms in English (Curated Deck, Topic, Passage, Operator) stay in code and docs only; `GLOSSARY.md` gives the on-screen names.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
