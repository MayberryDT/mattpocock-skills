---
name: to-tickets
description: Break a plan, spec, or the current conversation into a set of tracer-bullet tickets, each declaring its blocking edges, published to the configured tracker (edges as text in one file per ticket locally, or native blocking links on a real tracker).
disable-model-invocation: true
---

# To Tickets

Break a plan, spec, or conversation into a set of **tickets**: tracer-bullet vertical slices, each declaring the tickets that **block** it.

The issue tracker and triage label vocabulary should have been provided to you. If not, tell the user to run `/setup-matt-pocock-skills`. For Local Markdown, read the board contract at `../setup-matt-pocock-skills/ISSUE-BOARD-CONTRACT.md` before drafting; every ticket must populate its expandable mini-plan.

## Process

### 1. Gather context

Work from whatever is already in the conversation context. If the user passes a reference (a spec path, an issue number or URL) as an argument, fetch it and read its full body and comments.

Read the spec's linked implementation-reference artifact. If none exists, call the Skill tool with `implementation-reference-pass` before drafting. Continue only when it covers the work or records `Not required` with a concrete reason. Its Ticket mapping rows must already declare a Reference profile and contain the exact Markdown source links that each ticket will carry. Repair the artifact before ticketing if those rows contain only package names, project names, internal notes, product pages, or standards shorthand.

### 2. Explore the codebase (optional)

If you have not already explored the codebase, do so to understand the current state of the code. Ticket titles and descriptions should use the project's domain glossary vocabulary, and respect ADRs in the area you're touching.

Look for opportunities to prefactor the code to make the implementation easier. "Make the change easy, then make the easy change."

### 3. Draft vertical slices

Break the work into **tracer bullet** tickets.

<vertical-slice-rules>

- Each slice cuts a narrow but COMPLETE path through every layer (schema, API, UI, tests): vertical, NOT a horizontal slice of one layer
- A completed slice is demoable or verifiable on its own
- Each slice is sized to fit in a single fresh context window
- Any prefactoring should be done first
- A small internal refactor with no user-visible behavior is one coherent, verifiable slice at the module boundary; do not invent a user-facing story or force expand-contract unless its blast radius requires it

</vertical-slice-rules>

Give each ticket its **blocking edges**: the other tickets that must complete before it can start. A ticket with no blockers can start immediately.

When the work contains both automatable product functionality and human-directed visual polish, publish them as separate feature tracks so they become separate board tabs. Functional tickets own correctness and complete behavior. Polish tickets are `blocked (human-tandem)`, name the human judgment required in Agent notes, and depend on the functional surfaces they refine.

**Wide refactors are the exception to vertical slicing.** A **wide refactor** is one mechanical change (rename a column, retype a shared symbol) whose **blast radius** fans across the whole codebase, so a single edit breaks thousands of call sites at once and no vertical slice can land green. Don't force it into a tracer bullet; sequence it as **expand–contract**. First expand: add the new form beside the old so nothing breaks. Then migrate the call sites over in batches sized by blast radius (per package, per directory), each batch its own ticket blocked by the expand, keeping CI green batch to batch because the old form still exists. Finally contract: delete the old form once no caller remains, in a ticket blocked by every migrate batch. When even the batches can't stay green alone, keep the sequence but let them share an integration branch that all block a final integrate-and-verify ticket; green is promised only there.

### 4. Quiz the user

Present the proposed breakdown as a numbered list. For each ticket, show:

- **Title**: short descriptive name
- **Blocked by**: which other tickets (if any) must complete first
- **What it delivers**: the end-to-end behaviour this ticket makes work
- **Implementation references**: the Reference profile, exact source-linked dependency, mature behavior precedent, source-linked platform contract, ownership boundary, and proof this slice owns

Ask the user:

- Does the granularity feel right? (too coarse / too fine)
- Are the blocking edges correct: does each ticket only depend on tickets that genuinely gate it?
- Should any tickets be merged or split further?
- Do the reference mapping and proof obligations match the approved behavior?

Iterate until the user approves the breakdown.

### 5. Publish the tickets to the configured tracker

Publish the approved tickets into a validation-pending state. **How** depends on the tracker `/setup-matt-pocock-skills` configured; the tickets are the same either way, only the shape of the blocking edges changes:

- **Local files** → write one normalized file per ticket under `.scratch/<feature-slug>/issues/<NN>-<slug>.md`, numbered from `01` in dependency order (blockers first), with status `blocked (reference-validation)`. Each file's machine-readable and human-readable "Blocked by" fields name the same dependencies. Use the complete per-ticket template below: one ticket per file, never a combined file or a summary-only card.
- **A real issue tracker (GitHub, Linear, …)** → publish one issue without the `ready-for-agent` state per ticket in dependency order (blockers first) so each ticket's blocking edges can reference real identifiers. Use the platform's native blocking / sub-issue relationship where it has one; otherwise set each ticket's "Blocked by" to the blocking issues. Do not apply `ready-for-agent` yet.

Work the **frontier**: any ticket whose blockers are all done. For a purely linear chain that means top to bottom.

Always validate the artifact with `python3 <implementation-reference-pass-skill-dir>/scripts/validate_reference_artifact.py <artifact>`. For Local Markdown, add `--tickets <ticket-directory> --require-complete-ticket`. For a remote tracker, fetch every published issue body into a temporary directory as one Markdown file per issue and pass that directory with `--tickets <temporary-directory> --require-complete-ticket`; discard the temporary copies after validation. If remote bodies link the artifact by URL, also pass `--artifact-reference <exact-artifact-url>` so a matching filename on the wrong host cannot pass. The deterministic validator checks each ticket's exact Reference mapping key, profile, canonical public source set, and proof against the artifact row, and binds that row back to the research tables. Each expanded card must be actionable by itself: direct dependencies link official sources and state versions and ownership boundaries, behavior references link mature public open-source repositories and name the exact flow plus do-not-copy boundary, and platform contracts link authoritative sources. Required work may not use `Not applicable` for behavior; `internal-only` is valid only under a `Not required` artifact. Behavior and platform fields must not reuse one source identity. Publication is incomplete while a ticket relies on opening the artifact to discover those sources, lacks the mapping key, profile, or any of the four fields, uses an invalid absence, omits proof, or lacks a normalized section.

Only after every ticket passes both structural validation and the artifact comparison may it become agent-ready:

- **Local files** → set tickets with no unfinished blockers to `ready-for-agent` and dependency-gated tickets to `blocked`. Then run `issues:reconcile` and `issues:reconcile:apply`, and verify `/api/board` contains every ticket in the intended tab and each expanded card exposes every normalized section. Publication is incomplete while any card says "No checklist" or lacks its mini-plan.
- **A real issue tracker** → apply the intended blocking relationships after validation. Apply `ready-for-agent` only to the current frontier whose blockers are already done; leave dependency-gated tickets without that state until they join the frontier.

If validation fails, leave Local Markdown tickets at `blocked (reference-validation)` or remote issues without `ready-for-agent`, correct the artifact or bodies, and rerun validation. Never advertise a partially validated batch as agent-ready.

Do NOT close or modify any parent issue.

<local-ticket-template>

# <NN> - <Ticket title>

**Status:** blocked (reference-validation)

**Blocked by:** the numbers/titles of the tickets that gate this one, or "None (can start immediately)".

## What to build

The narrow end-to-end behaviour this ticket makes work, from the user's perspective.

## Implementation outline

1. A short execution step with a checkable result.
2. A short execution step with a checkable result.

## Required implementation references

- **Reference artifact:** [Feature implementation references](path-or-URL-to-the-artifact)
- **Reference mapping key:** Exact Ticket mapping first-column value, or `Not applicable because ...` only when the artifact Status is Not required
- **Reference profile:** `user-facing` | `integration-or-mechanism` | `internal-only`
- **Use directly:** [Exact package, component, module, or protocol with selected version](official-source-URL), followed by its ownership boundary. If none applies, write `Not applicable because ...`.
- **Behavior reference:** [Mature public open-source project](source-repository-URL), followed by the exact observable flow and explicit do-not-copy boundary. Product docs or internal precedent may follow as supplemental evidence. `Not applicable because ...` is allowed only for `internal-only` work under a `Not required` artifact.
- **Platform contract:** [Native API, element, accessibility pattern, protocol, or standard](authoritative-source-URL), followed by the required behavior. If none applies, write `Not applicable because ...`.
- **Prove explicitly:** The automated or human evidence that proves fidelity to the named references.

## Acceptance criteria

- [ ] Acceptance criterion 1
- [ ] Acceptance criterion 2

## Verification plan

- The evidence, command, or human check that proves the criteria.

## Scope boundaries

- Adjacent work this ticket does not own.

## Agent notes

- Handoff context, decisions, or human-intervention constraints.

## Blocked by

- The named blocking ticket, or "None (can start immediately)".

## Comments

- YYYY-MM-DD: Ticket created. Include useful provenance or intent.

</local-ticket-template>

<issue-template>

## Parent

A reference to the parent issue on the tracker (if the source was an existing issue, otherwise omit this section).

## What to build

The end-to-end behaviour this ticket makes work, from the user's perspective, not layer-by-layer implementation.

## Implementation outline

1. A short execution step with a checkable result.
2. A short execution step with a checkable result.

## Required implementation references

- **Reference artifact:** [Feature implementation references](path-or-URL-to-the-artifact)
- **Reference mapping key:** Exact Ticket mapping first-column value, or `Not applicable because ...` only when the artifact Status is Not required
- **Reference profile:** `user-facing` | `integration-or-mechanism` | `internal-only`
- **Use directly:** [Exact package, component, module, or protocol with selected version](official-source-URL), followed by its ownership boundary. If none applies, write `Not applicable because ...`.
- **Behavior reference:** [Mature public open-source project](source-repository-URL), followed by the exact observable flow and explicit do-not-copy boundary. Product docs or internal precedent may follow as supplemental evidence. `Not applicable because ...` is allowed only for `internal-only` work under a `Not required` artifact.
- **Platform contract:** [Native API, element, accessibility pattern, protocol, or standard](authoritative-source-URL), followed by the required behavior. If none applies, write `Not applicable because ...`.
- **Prove explicitly:** The automated or human evidence that proves fidelity to the named references.

## Acceptance criteria

- [ ] Criterion 1
- [ ] Criterion 2

## Verification plan

- The evidence, command, or human check that proves the criteria.

## Scope boundaries

- Adjacent work this ticket does not own.

## Agent notes

- Handoff context, decisions, or human-intervention constraints.

## Blocked by

- A reference to each blocking ticket, or "None (can start immediately)".

## Comments

- YYYY-MM-DD: Ticket created. Include useful provenance or intent.

</issue-template>

In either form, avoid implementation file paths or code snippets: they go stale fast. The required reference-artifact path is the deliberate exception. If a prototype produced a snippet that encodes a decision more precisely than prose can (state machine, reducer, schema, type shape), inline it and note briefly that it came from a prototype. Trim to the decision-rich parts, not a working demo, just the important bits.
