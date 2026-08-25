# Implementation references

Feature work in this repo uses a binding implementation-reference pass before its spec or agent-ready ticket is published. The pass keeps agents from inventing interaction behavior, platform semantics, protocols, persistence rules, or integration mechanics that mature libraries and products have already solved.

## Artifact

Write one report per feature at `.research/<feature-slug>-implementation-references.md`. Specs link the report and bind its selected choices. A wholly internal change may record `Not required`, but only with a concrete reason showing that user-visible and external behavior is unchanged.

Classify findings as:

- **Use directly**: a Markdown link to the exact dependency, component, module, or protocol, with its selected version and ownership boundary
- **Behavior reference only**: a Markdown link to a mature public open-source repository, the exact observable behavior to reproduce, and the behavior, styling, code, or architecture not to copy
- **Platform contract**: a Markdown link to the authoritative native API, element, accessibility pattern, protocol, or standard, plus the required behavior
- **Evaluated but not selected**: a credible alternative and why it lost

## Ticket contract

Every implementation ticket contains a Reference mapping key, Reference profile, and all four fields under `## Required implementation references`:

- **Reference artifact:** descriptive Markdown link to the full feature report
- **Reference mapping key:** exact first-column value from the artifact Ticket mapping, or a justified absence only when the artifact Status is Not required
- **Reference profile:** `user-facing`, `integration-or-mechanism`, or `internal-only`; it must match the artifact mapping
- **Use directly:** direct official source link, selected version, and ownership boundary, or `Not applicable because ...`
- **Behavior reference:** direct mature public open-source repository link, exact observable flow, and explicit do-not-copy boundary; `Not applicable because ...` is allowed only for `internal-only` work under a `Not required` artifact
- **Platform contract:** direct authoritative source link and required behavior, or `Not applicable because ...`
- **Prove explicitly:** the evidence that proves fidelity; never `None`

The ticket carries only references relevant to its slice, but carries their source links and boundaries with them. The full rationale stays in the artifact. The ticket must be actionable from its expanded card without using the artifact as an index. Internal precedent, product pages, and standards may supplement but cannot replace a mature public open-source behavior precedent for a `user-facing` surface. Behavior and platform fields must use different sources.

The gate recognizes public repository links on GitHub, GitLab, Codeberg, Bitbucket, and SourceHut. Localhost, private IP, Tailscale, GBrain, and other internal links are supplemental context, never primary public sources.

URL shape is not proof. Research must open every selected repository and the exact source, test, or maintained example that demonstrates the claimed behavior, then record the date under the artifact's `Source verification` provenance field.

Required artifacts may use only `user-facing` and `integration-or-mechanism` rows, both with a public source repository behavior precedent. `internal-only` is the fast path for a wholly internal `Not required` artifact, whose ticket uses justified absences.

Tickets are published in a validation-pending state. They become `ready-for-agent` only after the reference artifact and complete ticket body pass deterministic validation. The validator uses the Reference mapping key to require the mapped profile, exact canonical public source set, and proof in the ticket, and binds each mapped source back to the research tables. Local board reconciliation applies the same check against a resolvable local artifact, returns invalid agent-ready tickets to a blocked validation state, and never promotes a ticket with an invalid contract or malformed blocker metadata.

## Amendment rule

Implementation may not silently substitute a selected dependency or invent behavior when a reference proves incompatible. Record the evidence, amend the artifact and spec, update every affected ticket, then continue. Code review treats reference fidelity as part of the Spec axis.
