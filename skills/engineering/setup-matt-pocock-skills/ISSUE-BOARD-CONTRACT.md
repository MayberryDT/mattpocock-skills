# Local Markdown issue-board contract

This is the single source of truth for the Local Markdown board installed by `setup-matt-pocock-skills`. The files in `issue-board/` are the neutral executable scaffold. A repository copy is complete only after it satisfies every requirement below.

## Product contract

- Markdown under the main checkout's `.scratch/<track>/` is the only source of truth. The board is read-only.
- Each `.scratch/<track>/` with an `issues/` directory is a separate tab. Start on the first tab and remember the selected tab; do not add an aggregate “All tracks” view.
- The fixed left-to-right flow is `Blocked → Open → In progress → Done`. There is no `Other` column.
- Cards are dense and collapsed by default. A card expands in place to show its mini-plan, acceptance checklist, verification, boundaries, agent notes, dependency metadata, path, and recent comments.
- The board re-reads Markdown every three seconds without a restart and preserves the selected tab and expanded cards across refreshes.
- The dependency reconciler maintains the ready frontier. It never promotes a ticket whose required implementation-reference fields are missing, hollow, or unexplained, whose local artifact link cannot be resolved, whose proof is absent or postponed, or whose blocker metadata cannot be parsed. It returns an invalid `ready-for-agent` ticket to a blocked validation state. Human-tandem work stays blocked until a human explicitly advances it.

## Project identity

Treat the scaffold as interaction architecture, not a finished visual theme. Before presenting a new board:

1. Inspect the project's visual source of truth, design tokens, application shell, logo/favicon, typography, and domain vocabulary.
2. Adapt the board title, mark, colors, typography, spacing, borders, and copy so it is recognizably the same product at a glance.
3. Preserve the board interaction contract, semantic HTML, keyboard focus, reduced-motion behavior, status mapping, API routes, and refresh behavior.

If the project has no established visual language, use the neutral scaffold and record that absence in the setup closeout. “Project-branded” is complete when the board can be identified without reading the browser URL and its contrast/focus behavior remains usable.

## Normalized implementation ticket

Every implementation ticket uses this section order:

```markdown
# <NN> - <Title>

**Status:** <canonical status>

**Blocked by:** <machine-readable ticket references or None>

## What to build

<Narrow end-to-end outcome from the user's perspective.>

## Implementation outline

1. <Execution step with a checkable result.>
2. <Execution step with a checkable result.>

## Required implementation references

- **Reference artifact:** [<Feature implementation references>](<path or URL>)
- **Reference mapping key:** <Exact Ticket mapping first-column value, or `Not applicable because ...` only when artifact Status is Not required>
- **Reference profile:** `user-facing` | `integration-or-mechanism` | `internal-only`
- **Use directly:** [<Exact dependency, component, module, or protocol with selected version>](<official source URL>) plus its ownership boundary, or `Not applicable because ...`.
- **Behavior reference:** [<Mature public open-source project>](<source repository URL>) plus the exact observable flow and explicit do-not-copy boundary; `Not applicable because ...` is allowed only for `internal-only` work under a `Not required` artifact.
- **Platform contract:** [<Native API, element, accessibility pattern, protocol, or standard>](<authoritative source URL>) plus the required behavior, or `Not applicable because ...`.
- **Prove explicitly:** <Automated or human evidence that proves fidelity.>

## Acceptance criteria

- [ ] <Observable criterion.>
- [ ] <Observable criterion.>

## Verification plan

- <Evidence, command, or human check.>

## Scope boundaries

- <Explicitly excluded adjacent work.>

## Agent notes

- <Handoff context, decisions, or human-intervention constraints.>

## Blocked by

- <Human-readable named dependency, or None (can start immediately).>

## Comments

- YYYY-MM-DD: Ticket created. <Useful context.>
```

`**Blocked by:**` drives reconciliation. `## Blocked by` explains the same edges to humans; keep them synchronized. The outline is a small execution plan, not a brittle file-by-file prescription. Required references link their artifact, select an artifact row by exact Reference mapping key, declare the matching Reference profile, and use all four labelled fields. Required artifacts allow only `user-facing` and `integration-or-mechanism` rows, both with repository behavior precedents. `internal-only` and behavior absence are valid only under a `Not required` artifact; proof is never absent. Tickets stay `blocked (reference-validation)` until that contract validates. Behavior-only examples are acceptance input, not permission to copy incompatible code, styling, or assets. Acceptance criteria are observable completion conditions. Verification names evidence. Scope boundaries prevent adjacent-ticket creep. Agent notes are the handoff channel. Comments are append-only.

## Live progress protocol

The checklist is live telemetry for the human watching the board.

1. On start, set `**Status:** in-progress` and append a dated `## Comments` note before implementation begins.
2. As soon as an acceptance criterion is satisfied, mark its checkbox and append a dated progress note before moving to the next criterion. Criteria satisfied by one atomic change may be checked together and named together in one note.
3. A ticket with three or more criteria must persist at least one intermediate checklist state (`0 < complete < total`) before it reaches all-complete. The only exception is evidence that the ticket was already complete before work began; record that discovery explicitly.
4. Record blockers when discovered, decisions when made, and verification results when obtained. Do not wait for closeout to backfill the activity history.
5. On finish or block, update status, the remaining checklist state, and a dated note in the main checkout; then run `issues:reconcile` and `issues:reconcile:apply`.

Progress is current when the live board's checklist count and newest comment describe the last completed criterion or meaningful batch, not merely the start or final result.

## Verification gate

Setup is complete only when:

- the scaffold tests pass;
- `/health`, `/api/board`, and `/` respond from the persistent main-checkout service;
- two fixture tracks render as separate tabs;
- cards expand and collapse with all normalized sections visible;
- every implementation ticket exposes a valid Reference mapping key, Reference profile, and all four required implementation-reference fields, with a reason for every legal absence;
- a Markdown checkbox/comment edit appears without restarting the server;
- the project-specific visual adaptation is inspected at desktop and narrow widths; and
- the reported review URL is reachable by the human (Tailscale/MagicDNS on a remote host).
