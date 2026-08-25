---
name: implement
description: "Implement a piece of work based on a spec or set of tickets."
disable-model-invocation: true
---

Implement the work described by the user in the spec or tickets.

Before touching code, run the implementation-reference preflight:

1. Read the spec's implementation-reference artifact and the ticket's `Reference mapping key`, `Reference profile`, and four reference fields: `Use directly`, `Behavior reference`, `Platform contract`, and `Prove explicitly`. The key must select one artifact mapping row, and the profile, exact canonical public source set, and proof must match that row. Required work uses `user-facing` or `integration-or-mechanism` and links a mature public open-source behavior repository; `internal-only` is valid only under a `Not required` artifact. The ticket itself must directly link every actionable upstream source and state the selected version, ownership, observable behavior, and explicit do-not-copy boundary without using the artifact as an index. Internal precedent, a product page, or a platform standard alone is incomplete. The behavior and platform fields must not reuse the same source identity. If either artifact or ticket is missing or incomplete, call the Skill tool with `implementation-reference-pass` and amend the planning artifacts before code.
2. Run the implementation-reference validator against the artifact and named ticket before code. For a complete implementation ticket, use `python3 <implementation-reference-pass-skill-dir>/scripts/validate_reference_artifact.py <artifact> --tickets <directory-containing-only-the-ticket> --require-complete-ticket`; add `--artifact-reference <exact-artifact-url>` when the ticket links a remote URL. Repair any failure before continuing.
3. Confirm selected dependencies and upstream contracts still match the installed versions and locked project decisions. For small direct work with no spec or ticket, call the Skill tool with `implementation-reference-pass`; it may take the lightweight `Not required` path for a wholly internal change, then validate the artifact alone.
4. Open the direct links, restate the ownership and do-not-copy boundaries, and state the evidence this run must produce. Treat behavior references as observable acceptance input, not permission to copy code or styling. Every `Prove explicitly` obligation must produce recorded evidence; it may not be deferred or replaced with `None`.

If a selected reference is unavailable or incompatible, do not silently substitute another package or invent new behavior. Capture the evidence, amend the reference artifact and spec, update every affected ticket, then continue.

When the work comes from a Local Markdown ticket, read `docs/agents/issue-tracker.md` and the named ticket before touching code. Respect the main-checkout board rules:

1. Set the ticket to `in-progress` and append a dated start comment before implementation.
2. Treat acceptance checkboxes as live telemetry. As soon as a criterion is satisfied, check it and append a dated progress note before starting the next criterion. If one atomic change satisfies several criteria, update and name that batch together.
3. For a ticket with three or more criteria, persist at least one intermediate checklist state before all-complete. Keep decisions, blockers, and verification results current as they happen.

Call the Skill tool with `tdd` where possible, at pre-agreed seams. Include the ticket's `Prove explicitly` obligations in the red-green slices.

Run typechecking regularly, single test files regularly, and the full test suite once at the end.

Once done, call the Skill tool with `code-review` to review the work, including reference fidelity. For direct work with no spec, pass the implementation-reference artifact and agreed conversation plan as the Spec-axis source.

Resolve every material Standards or Spec finding before committing. Re-run the affected proof after a fix and record the result. A hard standard breach, missing requirement, silent reference substitution, ownership-boundary violation, or unmet proof obligation blocks completion. If required evidence needs a human or unavailable target device, mark the ticket blocked or human-tandem instead of claiming done.

After review and final verification, update the remaining checklist and dated comments, set the final status, and run `issues:reconcile` followed by `issues:reconcile:apply`. Confirm the persistent board reflects the final state before closeout.

Commit your work to the current branch.
