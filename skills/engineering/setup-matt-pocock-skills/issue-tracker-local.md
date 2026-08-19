# Issue tracker: Local Markdown

Issues and specs for this repo live as Markdown files in `.scratch/`. A read-only live board mirrors those files; Markdown remains the only source of truth.

## Conventions

- One feature per directory: `.scratch/<feature-slug>/`
- The spec is `.scratch/<feature-slug>/spec.md`
- Implementation issues are one file per ticket at `.scratch/<feature-slug>/issues/<NN>-<slug>.md`, numbered from `01`, never a single combined tickets file
- Triage state is recorded as a `**Status:**` line near the top of each issue file (see `triage-labels.md` for the role strings)
- Dependencies are recorded as a `**Blocked by:**` line. Use a same-track ticket number (`01`) or a qualified `<feature-slug> 01` reference.
- Comments and conversation history append to the bottom of the file under a `## Comments` heading

## Status lifecycle and board columns

The board columns are ordered left to right by completion:

| Column | Statuses |
| --- | --- |
| Blocked | `blocked`, `wontfix`, deferred/held/cancelled/unknown states |
| Open | `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human` |
| In progress | `in-progress`, `in-review` |
| Done | `done`, `complete` |

There is no `Other` column. Do not use bare `open`; use the specific Open-column status that describes ownership.

## Agent duty

Do not start a ticket unless the human explicitly names it in the conversation. Whenever a ticket starts, finishes, or blocks:

1. Update `**Status:**`, acceptance checkboxes, and a dated `## Comments` note in the main checkout.
2. Run `npm run issues:reconcile` and inspect the dry run.
3. Run `npm run issues:reconcile:apply` to promote newly free tickets and re-block tickets with unfinished dependencies.
4. If working in a worktree, ensure the permanent board's main-checkout Markdown receives the same update.

Closing a ticket without maintaining the dependency frontier is a process bug. Human-tandem tickets remain blocked even after dependencies clear.

## Live board

- Start: `npm run issues:board`
- Test: `npm run issues:test`
- Health: `GET /health`
- JSON: `GET /api/board` or `GET /api/board.json`
- UI: `GET /`

The board re-reads Markdown on every request and stores no state. Prefer the persistent user-level systemd service rooted at the main checkout when available.

## When a skill says "publish to the issue tracker"

Create a new file under `.scratch/<feature-slug>/` (creating the directory if needed).

## When a skill says "fetch the relevant ticket"

Read the file at the referenced path. The user will normally pass the path or the issue number directly.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a file with one **child** file per ticket.

- **Map**: `.scratch/<effort>/map.md` (the Notes / Decisions-so-far / Fog body).
- **Child ticket**: `.scratch/<effort>/issues/NN-<slug>.md`, numbered from `01`, with the question in the body. A `Type:` line records the ticket type (`research`/`prototype`/`grilling`/`task`); a `Status:` line records `claimed`/`resolved`.
- **Blocking**: a `Blocked by: NN, NN` line near the top. A ticket is unblocked when every file it lists is `resolved`.
- **Frontier**: scan `.scratch/<effort>/issues/` for files that are open, unblocked, and unclaimed; first by number wins.
- **Claim**: set `Status: claimed` and save before any work.
- **Resolve**: append the answer under an `## Answer` heading, set `Status: resolved`, then append a context pointer (gist + link) to the map's Decisions-so-far in `map.md`.
