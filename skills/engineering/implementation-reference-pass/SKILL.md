---
name: implementation-reference-pass
description: Use when planning or implementing user-visible behavior, external integrations, concurrency, persistence, accessibility, or other mechanics that should rely on proven upstream references.
---

# Implementation Reference Pass

Turn externally solved mechanics into a source-linked, binding implementation contract before code is written. The output separates packages to install from products whose behavior should be studied, platform rules that must be obeyed, and candidates that were deliberately rejected.

**Core invariant:** an implementation ticket is self-contained. Its expanded card names and links the exact upstream sources an implementer must open. The artifact provides the full rationale, but it is never a substitute for actionable ticket fields.

Every mapping row and ticket declares exactly one **Reference profile**:

- `user-facing`: a human sees or operates the changed UI, CLI, notification, or interaction. `Behavior reference` is mandatory and must link a mature public open-source repository that implements the exact flow.
- `integration-or-mechanism`: the ticket changes an externally observable protocol, service integration, persistence rule, concurrency rule, or other non-UI mechanism. `Behavior reference` is mandatory and links the maintained public upstream repository that demonstrates the mechanism.
- `internal-only`: the change preserves all user-visible and externally observable behavior. This profile is valid only with an artifact whose Applicability Status is `Not required`; its mapping key and source fields use justified absences.

The profile is a gate input, not descriptive prose. Do not weaken `user-facing` to another profile to avoid researching a behavior precedent.

## The gate

Run the pass before a feature spec is published, before an incoming feature issue becomes `ready-for-agent`, or as a lightweight preflight before direct implementation.

The pass is **not required** only when the change is wholly internal and does not alter user-visible behavior, external integration behavior, persistence, concurrency, security, accessibility, or platform semantics. Record `Not required` and a concrete reason. A bare `None` is not a decision.

Bug fixes may reuse an existing reference artifact when the bug does not change its contract. Confirm that the cited sources and selected versions are still applicable.

## Inputs

Read the conversation, relevant specs and tickets, project instructions, dependency manifests, architecture decisions, domain glossary, prototypes, and existing research. Treat locked repository decisions as constraints. Do not reopen or silently replace them because a different library looks attractive.

## Process

### 1. Inventory externally solved mechanics

List every concern where guessing commonly creates a plausible but wrong product:

- interaction behavior, including keyboard, focus, scrolling, responsive layout, loading, empty, error, interruption, and recovery states
- accessibility patterns and native element semantics
- browser, operating-system, or device APIs and permission lifecycles
- persistence, offline work, retry, idempotency, synchronization, and concurrency
- authentication, upload, messaging, payment, mapping, search, and other protocols
- schemas and cross-client or service contracts
- test tools needed to prove the behavior at the right seam

Map each concern to the user surface or future ticket that owns it. Do not use a generic UI checklist as a substitute for surface-specific behavior.

### 2. Preserve constraints

Record the selected framework, existing dependency families, platform targets, architectural boundaries, visual direction, licenses, and decisions already locked by the repo. Prefer one coherent primitive family and one source of truth per contract. A replacement requires evidence and an explicit amendment upstream.

### 3. Research primary sources

Call the Skill tool with `research` for the unresolved concerns. Group related questions, but make each question answerable. Require current primary sources:

- official documentation, specifications, and standards
- the dependency's source repository, release notes, and maintained examples
- mature open-source products that exercise the exact behavior in production

For every user-facing surface, select at least one mature public open-source repository that demonstrates the relevant interaction flow and edge states. Link the repository itself, name the behavior to reproduce, and name the behavior, visuals, code, or architecture that must not be copied. Product documentation may supplement the repository link. An internal product, GBrain page, screenshot, or project design document may also supplement that precedent, but it cannot replace the public source repository. A standard such as WCAG is a platform contract, not a behavior precedent. The same source link may not fill both `Behavior reference` and `Platform contract`.

The deterministic gate recognizes repository links on GitHub, GitLab, Codeberg, Bitbucket, and SourceHut. It rejects localhost, private IP, Tailscale, GBrain, and other internal links as primary public sources. Internal links may still follow the required public source as supplemental context.

For an `integration-or-mechanism` ticket, use an upstream implementation or maintained example of the exact mechanism as the behavior precedent. If no behavior precedent applies because the change is wholly internal, take the artifact-level `Not required` path and classify the ticket `internal-only`; do not downgrade a Required row to bypass research. Lack of research is not a reason.

For technical claims, do not rely on comparison blogs, generated package lists, search snippets, or repository popularity alone. Record the research date, selected version or compatibility range, license implications, and the exact source URL supporting each claim.

### 4. Classify every result

Use these classifications without blending them:

- **Use directly**: install or call this dependency, component, module, or protocol. Link its official documentation or source repository, name the selected version or compatibility range, and state the exact ownership boundary.
- **Behavior reference only**: link a mature product or repository and reproduce a named observable flow or test idea. State what not to copy. Internal precedent may supplement this link but cannot replace it for user-facing work.
- **Platform contract**: link and follow a browser API, native element, accessibility pattern, protocol, or standard directly.
- **Evaluated but not selected**: preserve a credible rejected option and the reason it lost, so a later agent does not silently reintroduce it.

Selection must account for fit with the locked stack, maintenance and version status, accessibility, platform coverage, license, bundle or operational cost, and how the behavior will be verified. A library is not proof that the product behavior is complete.

Research may expose several product-valid behaviors, not merely different implementations of the same behavior. Do not choose among materially different user-visible outcomes on the user's behalf. Surface the concrete tradeoff, get the decision, then bind the implementation reference that serves it. Mechanical choices within an already settled outcome do not need another approval round.

### 5. Define ownership boundaries

For each direct dependency, state what it owns and what the application still owns. Pay special attention to durable truth, receipts, cache state, retries, focus, error presentation, and cross-platform contracts. This is where attractive abstractions most often overclaim.

### 6. Write the artifact

Write `.research/<feature-slug>-implementation-references.md`, following existing repo conventions when they are stricter. Use this structure:

```markdown
# <Feature> implementation references

## Applicability

- **Status:** Required | Not required
- **Reason:** <why this pass applies, or the concrete reason it does not>

## Verdict

<the selected stack and the central boundaries in plain language>

## Concern inventory

| Concern and surface | Failure if invented | Reference needed |
| --- | --- | --- |

## Selected implementation references

| Concern | Use directly | Version or compatibility range | Ownership boundary | Primary sources |
| --- | --- | --- | --- | --- |

## Behavior precedents

| Surface | Project and exact behavior | Do not copy | Primary sources |
| --- | --- | --- | --- |

## Platform contracts

| Surface | Contract | Required behavior | Primary sources |
| --- | --- | --- | --- |

## Evaluated but not selected

| Candidate | Why it was credible | Why it was not selected |
| --- | --- | --- |

## Ownership boundaries

<which layer owns durable truth, transient state, retries, focus, and validation>

## Ticket mapping

| Ticket or surface | Reference profile | Use directly, source-linked | Behavior reference, source-linked | Platform contract, source-linked | Prove explicitly |
| --- | --- | --- | --- | --- | --- |

## Provenance

- **Research date:** YYYY-MM-DD
- **Inputs read:** <specs, ADRs, prototypes, manifests>
- **Freshness checked:** <versions, releases, standards>
- **License notes:** <what can be used directly and what is observation-only>
- **Source verification:** <date every selected repository and exact behavior path was opened successfully>
```

For `Not required`, keep `Applicability`, `Verdict`, `Concern inventory`, and `Provenance`; explain why every inventory item is internal or unchanged. Do not fabricate empty library tables.
Its provenance still names the research date and the repository inputs inspected to justify the fast path.

### 7. Bind the result downstream

The spec must link this artifact and turn selected behavior into implementation and testing decisions. Every implementation ticket must contain:

```markdown
## Required implementation references

- **Reference artifact:** [<feature implementation references>](<path or URL>)
- **Reference mapping key:** <exact Ticket mapping first-column value, or `Not applicable because ...` only when artifact Status is Not required>
- **Reference profile:** `user-facing` | `integration-or-mechanism` | `internal-only`
- **Use directly:** [<exact package/component/module and version>](<official source>) plus its ownership boundary, or `Not applicable because ...`
- **Behavior reference:** [<mature public open-source project>](<source repository>) plus the exact observable flow and do-not-copy boundary; `Not applicable because ...` is allowed only for `internal-only` work under a `Not required` artifact
- **Platform contract:** [<native API/element/standard>](<authoritative source>) plus the required behavior, or `Not applicable because ...`
- **Prove explicitly:** <test or human evidence that proves fidelity>
```

Copy only the rows relevant to that ticket, but copy their exact mapping key, source links, ownership boundaries, do-not-copy boundary, and proof wording with them. Do not dump the whole research report into every issue. Do not leave a package name, repository name, GBrain slug, RFC number, or WCAG criterion as unlinked shorthand. An implementer must understand the choice and reach its primary source from the expanded ticket card without opening the artifact first. The validator uses canonical source identity to require the exact mapped sources, profile, and proof in the ticket. It also binds mapping sources back to the selected, behavior, and platform research tables.

For every `user-facing` ticket, `Behavior reference` must link a mature public open-source implementation. Link product docs or internal project precedent separately in the same field when useful. Never put a standards link in that slot, and never reuse the same link in `Platform contract`. `Prove explicitly` must exercise the named behavior, including keyboard, focus, scrolling, responsive layout, loading, empty, error, interruption, and recovery paths that exist on that surface.

If implementation later proves a selection incompatible, stop before substituting. Capture the evidence, amend the reference artifact and spec, update affected tickets, then continue from the new contract.

## Completion check

The pass is complete only when:

- every relevant externally solved concern is covered or explicitly ruled not applicable
- direct dependencies, behavior precedents, platform contracts, and rejected candidates are distinguishable
- every material claim links to a primary source
- selected versions, licenses, and ownership boundaries are recorded
- each Required mapping row is `user-facing` or `integration-or-mechanism`; `internal-only` appears only under a `Not required` artifact
- each user-facing surface has a mature public open-source behavior precedent, not only an internal precedent, product page, or standard
- behavior and platform fields use different source identities and classifications, including when links point to different paths in one repository
- each Ticket mapping reference cell contains its direct Markdown source link or a justified `Not applicable because ...`
- each future ticket links the artifact, names its exact Reference mapping key, and has its Reference profile plus all four downstream reference fields with direct source links and enough context to act without first opening the artifact
- the artifact passes `python3 scripts/validate_reference_artifact.py <artifact>`, using this skill's script path

When validating tickets, add `--tickets <directory> --require-complete-ticket`. If a hosted ticket links the artifact by URL, pass `--artifact-reference <exact-artifact-url>`; a matching filename is not sufficient identity.

The validator is a structural floor, not semantic proof. A repository-shaped URL can still be nonexistent, abandoned, or unrelated. During research, open every selected repository and the exact source, test, or maintained example that demonstrates the claimed behavior; record that check under `Source verification`. After validation, still verify that every inventory concern is covered, every material claim reaches its owning primary source, and every ticket mapping matches the selected contract. The artifact is a planning input, not permanent truth. Recheck upstream compatibility during implementation and amend it when evidence changes.
