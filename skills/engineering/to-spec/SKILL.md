---
name: to-spec
description: "Turn the current conversation into a spec, run the implementation-reference gate, confirm test seams, and publish it to the project issue tracker without reopening the product interview."
disable-model-invocation: true
---

This skill takes the current conversation context and codebase understanding and produces a spec. Do not reopen a broad product interview. Synthesize what is known, pausing only for a materially different user-visible choice exposed by reference research and for the required test-seam confirmation.

The issue tracker and triage label vocabulary should have been provided to you. If not, tell the user to run `/setup-matt-pocock-skills`. Local Markdown is the default; when configured, read `../setup-matt-pocock-skills/ISSUE-BOARD-CONTRACT.md` and publish to `.scratch/<feature-slug>/spec.md` so `/to-tickets` can create its standard board tab(s).

## Process

1. Explore the repo to understand the current state of the codebase, if you haven't already. Use the project's domain glossary vocabulary throughout the spec, and respect any ADRs in the area you're touching.

2. Call the Skill tool with `implementation-reference-pass`. It must write or refresh `.research/<feature-slug>-implementation-references.md`, preserving locked repo decisions. The pass may record `Not required` only with a concrete reason. If research exposes a materially different user-visible choice that the conversation never settled, resolve that decision with the user before synthesis. Do not publish the spec while any applicable interaction, platform, protocol, persistence, or integration concern lacks a selected reference or an explicit exclusion. Every Required Ticket mapping row must declare `user-facing` or `integration-or-mechanism` and contain the direct Markdown source links that `/to-tickets` will copy; `internal-only` is valid only under a `Not required` artifact. Every Required row must link a mature public open-source behavior repository; internal precedent, product pages, and platform standards are supplemental categories, not substitutes. Behavior and platform fields must not reuse the same source identity.

3. Sketch out the seams at which you're going to test the feature. Existing seams should be preferred to new ones. Use the highest seam possible. If new seams are needed, propose them at the highest point you can. The fewer seams across the codebase, the better - the ideal number is one.

Check with the user that these seams match their expectations.

4. Write the spec using the template below, then publish it to the project issue tracker. Apply the `ready-for-agent` triage label - no need for additional triage. If the solution separates automatable functional completeness from human-directed visual polish, make that boundary explicit in Implementation Decisions, including which surfaces require human-tandem tickets and which functional outcomes gate them.

<spec-template>

## Problem Statement

The problem that the user is facing, from the user's perspective.

## Solution

The solution to the problem, from the user's perspective.

## User Stories

A LONG, numbered list of user stories. Each user story should be in the format of:

1. As an <actor>, I want a <feature>, so that <benefit>

<user-story-example>
1. As a mobile bank customer, I want to see balance on my accounts, so that I can make better informed decisions about my spending
</user-story-example>

This list of user stories should be extremely extensive and cover all aspects of the feature.

## Implementation Decisions

A list of implementation decisions that were made. This can include:

- The modules that will be built/modified
- The interfaces of those modules that will be modified
- Technical clarifications from the developer
- Architectural decisions
- Schema changes
- API contracts
- Specific interactions

Do NOT include specific file paths or code snippets. They may end up being outdated very quickly.

Exception: if a prototype produced a snippet that encodes a decision more precisely than prose can (state machine, reducer, schema, type shape), inline it within the relevant decision and note briefly that it came from a prototype. Trim to the decision-rich parts, not a working demo, just the important bits.

## Implementation References

- Link the implementation-reference artifact with descriptive Markdown text.
- Bind and directly link each selected dependency, selected version, and ownership boundary.
- Record each future slice's Reference profile and link each `user-facing` slice to a mature public open-source behavior repository. Name the exact observable behavior to reproduce and state what not to copy. Internal project precedent and product pages may supplement it.
- Link each authoritative platform contract and state the required behavior.
- Record credible evaluated-but-not-selected options when their reintroduction would create ambiguity.
- State the amendment rule: evidence first, then update the artifact, spec, and affected tickets before substituting.

## Testing Decisions

A list of testing decisions that were made. Include:

- A description of what makes a good test (only test external behavior, not implementation details)
- Which modules will be tested
- Prior art for the tests (i.e. similar types of tests in the codebase)
- How tests prove the selected behavior precedents and platform contracts

## Out of Scope

A description of the things that are out of scope for this spec.

## Further Notes

Any further notes about the feature.

</spec-template>
