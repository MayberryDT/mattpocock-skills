## What it does

`implementation-reference-pass` turns proven libraries, mature product behavior, and platform rules into a source-linked reference contract before a feature is built. It inventories mechanics that should not be invented, researches them from [primary sources](https://www.aihero.dev/ai-coding-dictionary/primary-source), and writes one cited artifact that the spec, tickets, implementation, and review all consume.

It keeps four different things separate: code you use directly, behavior you reproduce without copying, contracts the platform already defines, and credible alternatives you rejected. That separation is what stops an attractive open-source example from silently becoming the product's architecture or visual design.

## When to reach for it

Type `/implementation-reference-pass`, or the [agent](https://www.aihero.dev/ai-coding-dictionary/agent) reaches for it automatically while planning, triaging, or starting work that has external mechanics.

| Work | What happens |
| --- | --- |
| User interaction, permissions, persistence, retries, protocols, accessibility, or third-party integration changes | Run the full pass before the spec or agent-ready ticket is published |
| A small direct build has no spec or ticket | Run a lightweight preflight before code |
| A bug preserves an existing reference contract | Reuse it after checking version and source freshness |
| A private rename or internal refactor changes no external behavior | Record `Not required` with the concrete reason |

For one bounded factual question, use [research](https://aihero.dev/skills-research). This skill is for turning a feature-wide set of findings into decisions that every downstream step must follow.

## Prerequisites

In a configured project, [setup-matt-pocock-skills](https://aihero.dev/skills-setup-matt-pocock-skills) installs the repo policy and pointer at `docs/agents/implementation-references.md`. The pass also reads the project's specs, architecture decisions, dependency manifests, domain glossary, prototypes, and any existing research so it preserves choices that are already locked.

## The reference gate

The leading idea is the **reference gate**: externally solved mechanics must be covered before planning crosses into implementation. Coverage does not mean adding a package for everything. It means choosing the right kind of authority for each concern:

- **Use directly** links an exact dependency, module, component, or protocol, names its selected version, and says what it owns.
- **Behavior reference only** links a mature public open-source repository, names the exact observable flow worth reproducing, and states what not to copy.
- **Platform contract** links the authoritative browser API, native element, accessibility pattern, protocol, or standard that governs behavior.
- **Evaluated but not selected** records a credible alternative so another session does not reintroduce it by accident.

The output lives at `.research/<feature>-implementation-references.md`. Each ticket links that artifact, then carries its own direct source links, boundaries, and proof. The artifact holds the full rationale; it is not an index the implementer must decode before understanding a ticket.

## Boundaries beat package lists

A package name alone is weak planning. The artifact says where its authority ends. A cache may own remote read state but not durable receipts. An upload client may own byte transfer but not the product's completed-work truth. An accessible component may own keyboard mechanics while the product still owns focus destination, persistence, and error copy.

That boundary is binding. If implementation finds it wrong, the [spec](https://www.aihero.dev/ai-coding-dictionary/spec), reference artifact, and affected [tickets](https://www.aihero.dev/ai-coding-dictionary/ticket) are amended before another dependency or behavior is substituted.

## Common questions

**Does every feature need a long library survey?**

No. The pass scales to the external risk. A private refactor takes the explicit `Not required` path. A chat composer may need only its input semantics, focus, scrolling, and test precedent. An offline upload workflow needs a deeper protocol, persistence, retry, and idempotency pass because guessing any one of them can lose or duplicate work.

**Is a behavior reference permission to copy an open-source project?**

No. It is acceptance input: reproduce the named observable behavior and study its tests. Code, assets, visual language, terminology, and architecture remain off limits until license and fit are separately established.

**Why not put the whole research report in every ticket?**

That creates drift and makes a ticket harder to scan. The artifact keeps the complete reasoning. Each ticket carries only its own direct dependency, behavior precedent, platform contract, proof obligation, and the links needed to open those sources from the expanded card.

**What if the selected library turns out not to work?**

That is evidence, not permission for a silent swap. Record the incompatibility, amend the artifact and spec, update affected tickets, then continue. The audit trail prevents one ticket from changing a shared contract behind the rest of the build.

**Does the pass replace product judgment or visual design?**

No. It removes avoidable invention from mechanics. When research exposes several materially different user-visible outcomes, it surfaces that choice instead of selecting on the user's behalf. Product meaning, domain language, visual direction, and deliberate tradeoffs remain the project's decisions.

## It's working if

- A spec links one current reference artifact instead of relying on remembered package names.
- Every externally solved concern is covered or explicitly ruled not applicable.
- Every Required ticket names the exact artifact Reference mapping key, declares `user-facing` or `integration-or-mechanism`, and contains all four labelled reference fields. `internal-only` is valid only under a `Not required` artifact.
- Every user-facing surface links a mature public open-source behavior repository; internal precedent, product pages, and standards stay supplemental.
- Behavior and platform fields use different canonical source identities; behavior absence cannot bypass research on a Required artifact.
- Provenance records when every selected repository and exact behavior source was opened successfully; URL shape alone is never treated as proof of existence or maturity.
- Implementation can state what each dependency owns and what remains application truth.
- Review can point to the exact reference or proof obligation when behavior drifts.

## Where it fits

This is a model-invoked gate inside the main build chain:

```txt
grill-with-docs → implementation-reference-pass → to-spec → to-tickets → implement → code-review
```

[grill-with-docs](https://aihero.dev/skills-grill-with-docs) surfaces unresolved mechanics and factual questions. [research](https://aihero.dev/skills-research) performs the primary-source reading. This pass classifies and binds the result; [to-spec](https://aihero.dev/skills-to-spec) records it, [to-tickets](https://aihero.dev/skills-to-tickets) propagates it, and [code-review](https://aihero.dev/skills-code-review) checks fidelity. For the whole map, use [ask-matt](https://aihero.dev/skills-ask-matt).
