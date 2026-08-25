# Issue tracker: Local Markdown

Issues and specs for this repo live as Markdown files in `.scratch/`. A read-only live board mirrors those files; Markdown remains the only source of truth.

## Conventions

- One feature per directory: `.scratch/<feature-slug>/`
- The spec is `.scratch/<feature-slug>/spec.md`
- Implementation issues are one file per ticket at `.scratch/<feature-slug>/issues/<NN>-<slug>.md`, numbered from `01`, never a single combined tickets file
- Triage state is recorded as a `**Status:**` line near the top of each issue file (see `triage-labels.md` for the role strings)
- Dependencies are recorded as a `**Blocked by:**` line. Use a same-track ticket number (`01`) or a qualified `<feature-slug> 01` reference.
- Comments and conversation history append to the bottom of the file under a `## Comments` heading

## Normalized implementation ticket

Every implementation ticket uses this section order so the collapsed card is scannable and the expanded card is a complete mini-plan:

1. `# <NN> - <Title>`
2. `**Status:**`
3. `**Blocked by:**`
4. `## What to build`
5. `## Implementation outline`
6. `## Required implementation references`
7. `## Acceptance criteria`
8. `## Verification plan`
9. `## Scope boundaries`
10. `## Agent notes`
11. `## Blocked by`
12. `## Comments`

The top `**Blocked by:**` line is machine-readable. The expanded `## Blocked by` section names the same dependencies for humans. Keep both synchronized and use parseable ticket references. Required implementation references link a resolvable local source artifact, select one artifact row by exact Reference mapping key, then declare a `user-facing`, `integration-or-mechanism`, or `internal-only` Reference profile and contain four labelled fields: `Use directly`, `Behavior reference`, `Platform contract`, and `Prove explicitly`. Every actionable field directly links its public upstream source and states the relevant behavior or ownership boundary. Required artifacts allow only `user-facing` and `integration-or-mechanism` rows, both with a mature public open-source behavior repository; internal precedent, product pages, and standards are supplemental, and the same source identity cannot fill the behavior and platform fields. `internal-only` and behavior absence are valid only under a `Not required` artifact, and proof is never absent. New tickets stay `blocked (reference-validation)` until the artifact and ticket mapping validate. The reconciler never promotes a dependency-cleared ticket with an incomplete reference contract or malformed blocker metadata. Comments are append-only and dated.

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

Do not start a ticket unless the human explicitly names it in the conversation. The checklist is live telemetry for the human watching the board:

- On start, set `**Status:** in-progress` and append a dated comment before implementation.
- Mark each acceptance checkbox and append a dated progress comment as soon as that criterion is satisfied, before moving to the next criterion. Criteria completed by the same atomic change may move together.
- A ticket with three or more criteria must persist at least one intermediate checklist state (`0 < complete < total`) before all-complete, unless evidence shows it was already complete before work began; record that discovery.
- Record decisions, blockers, and verification results when they happen. The newest comment and checklist count must describe current progress throughout execution.

Whenever a ticket starts, finishes, or blocks:

1. Update `**Status:**`, the current acceptance checkboxes, and a dated `## Comments` note in the main checkout.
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

The board re-reads Markdown on every request and stores no ticket state. Tabs and expanded cards are browser preferences only. Prefer the persistent user-level systemd service rooted at the main checkout when available.

Each feature directory is a separate board tab. Cards are collapsed by default and expand to show the normalized mini-plan, checklist, verification, scope boundaries, agent notes, dependencies, path, and recent comments. The board's visual styling must use the project's established design system so the project is identifiable at a glance.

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
