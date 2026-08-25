import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import {
  hasRequiredReferences,
  indexTickets,
  parseBlockers,
  reconcileTicket,
} from "./reconcile.mjs";

const completeReferences = `
## Required implementation references

- **Reference artifact:** [.research/chat-implementation-references.md](../../.research/chat-implementation-references.md)
- **Reference mapping key:** Composer
- **Reference profile:** user-facing
- **Use directly:** [Chat transport adapter](https://example.com/transport) at the selected major; the app owns message truth.
- **Behavior reference:** [Mattermost composer](https://github.com/mattermost/mattermost) sends with Enter and inserts a newline with Shift+Enter; do not copy its styling.
- **Platform contract:** [HTML textarea](https://html.spec.whatwg.org/multipage/form-elements.html#the-textarea-element) and native form submission own keyboard semantics.
- **Prove explicitly:** Run the composer keyboard interaction test.
`;

const completeArtifact = `
# Chat implementation references

## Applicability

- **Status:** Required
- **Reason:** The composer changes user-facing keyboard behavior.

## Verdict

Use the selected composer behavior.

## Concern inventory

| Concern | Failure | Reference |
| --- | --- | --- |
| Composer | Wrong keyboard behavior | Mattermost |

## Selected implementation references

| Concern | Use directly | Version or compatibility range | Ownership boundary | Primary sources |
| --- | --- | --- | --- | --- |
| Composer | [Chat transport](https://example.com/transport) | Stable major | App owns truth | [Transport docs](https://example.com/transport) |

## Behavior precedents

| Surface | Project and exact behavior | Do not copy | Primary sources |
| --- | --- | --- | --- |
| Composer | [Mattermost](https://github.com/mattermost/mattermost) sends on Enter | Visuals | [Mattermost source](https://github.com/mattermost/mattermost) |

## Platform contracts

| Surface | Contract | Required behavior | Primary sources |
| --- | --- | --- | --- |
| Composer | [HTML textarea](https://html.spec.whatwg.org/multipage/form-elements.html#the-textarea-element) | Native submission | [HTML textarea](https://html.spec.whatwg.org/multipage/form-elements.html#the-textarea-element) |

## Evaluated but not selected

| Candidate | Why credible | Why not selected |
| --- | --- | --- |
| Alternative | Maintained | Duplicates transport |

## Ownership boundaries

The app owns durable message truth.

## Ticket mapping

| Ticket or surface | Reference profile | Use directly | Behavior reference | Platform contract | Prove explicitly |
| --- | --- | --- | --- | --- | --- |
| Composer | user-facing | [Chat transport stable major](https://example.com/transport); the app owns message truth | [Mattermost](https://github.com/mattermost/mattermost) sends on Enter; do not copy visuals | [HTML textarea](https://html.spec.whatwg.org/multipage/form-elements.html#the-textarea-element) owns keyboard semantics | Run the composer keyboard interaction test. |

## Provenance

- **Research date:** 2026-08-19
- **Inputs read:** spec and manifest
- **Freshness checked:** current stable releases
- **License notes:** direct use and observation reviewed
- **Source verification:** opened repository and behavior sources on 2026-08-19
`;

function localReferenceFixture(referenceText = completeReferences) {
  const root = mkdtempSync(join(tmpdir(), "reference-gate-"));
  mkdirSync(join(root, ".research"));
  mkdirSync(join(root, ".scratch", "chat", "issues"), { recursive: true });
  const artifact = join(root, ".research", "chat-implementation-references.md");
  const ticket = join(root, ".scratch", "chat", "issues", "01-composer.md");
  writeFileSync(artifact, completeArtifact);
  const raw = referenceText.replace(
    "[.research/chat-implementation-references.md](../../.research/chat-implementation-references.md)",
    "[Chat implementation references](.research/chat-implementation-references.md)",
  );
  writeFileSync(ticket, raw);
  return { artifact, raw, ticket };
}

test("parses same-track and qualified blockers", () => {
  assert.deepEqual(parseBlockers("01; hosted-alpha 03", "local-publishing"), [
    { trackId: "local-publishing", number: "01" },
    { trackId: "hosted-alpha", number: "03" },
  ]);
  assert.deepEqual(parseBlockers("None (can start immediately)", "local-publishing"), []);
});

test("recognises a complete ticket reference contract", () => {
  assert.equal(hasRequiredReferences(completeReferences), true);
});

test("rejects reference fields whose sources are hidden in the artifact", () => {
  const unlinked = completeReferences
    .replace("[Chat transport adapter](https://example.com/transport)", "Chat transport adapter")
    .replace("[Mature chat composer](https://example.com/chat)", "Mature chat composer")
    .replace("[HTML textarea](https://html.spec.whatwg.org/multipage/form-elements.html#the-textarea-element)", "HTML textarea");
  assert.equal(hasRequiredReferences(unlinked), false);
});

test("rejects hollow and deferred ticket reference contracts", () => {
  assert.equal(
    hasRequiredReferences(
      completeReferences
        .replace("[Chat transport adapter](https://example.com/transport) at the selected major; the app owns message truth.", "-")
        .replace("Run the composer keyboard interaction test.", "Defer until after release."),
    ),
    false,
  );
  assert.equal(
    hasRequiredReferences(
      completeReferences.replace(
        "Run the composer keyboard interaction test.",
        "Skip all verification until launch.",
      ),
    ),
    false,
  );
});

test("rejects an artifact-shaped link that cannot resolve from the ticket", () => {
  assert.equal(hasRequiredReferences(completeReferences, "/tmp/missing/issues/01-chat.md"), false);
});

test("rejects a missing or unknown reference profile", () => {
  assert.equal(
    hasRequiredReferences(completeReferences.replace("- **Reference profile:** user-facing\n", "")),
    false,
  );
  assert.equal(hasRequiredReferences(completeReferences.replace("user-facing", "frontend-ish")), false);
});

test("rejects a missing reference mapping key", () => {
  assert.equal(
    hasRequiredReferences(completeReferences.replace("- **Reference mapping key:** Composer\n", "")),
    false,
  );
});

test("requires the ticket profile and sources to match its artifact mapping row", () => {
  const good = localReferenceFixture();
  assert.equal(hasRequiredReferences(good.raw, good.ticket), true);

  const unknown = localReferenceFixture(
    completeReferences.replace("**Reference mapping key:** Composer", "**Reference mapping key:** Unknown"),
  );
  assert.equal(hasRequiredReferences(unknown.raw, unknown.ticket), false);

  const wrongProfile = localReferenceFixture(
    completeReferences.replace("**Reference profile:** user-facing", "**Reference profile:** internal-only"),
  );
  assert.equal(hasRequiredReferences(wrongProfile.raw, wrongProfile.ticket), false);

  const wrongSource = localReferenceFixture(
    completeReferences.replace(
      "https://github.com/mattermost/mattermost",
      "https://github.com/zulip/zulip",
    ),
  );
  assert.equal(hasRequiredReferences(wrongSource.raw, wrongSource.ticket), false);
});

test("rejects internal or standards-only behavior precedent for a user-facing ticket", () => {
  assert.equal(
    hasRequiredReferences(
      completeReferences.replace(
        "https://github.com/mattermost/mattermost",
        "http://100.105.117.93:3131/sessions/example",
      ),
    ),
    false,
  );
  assert.equal(
    hasRequiredReferences(
      completeReferences.replace(
        "[Mattermost composer](https://github.com/mattermost/mattermost) sends with Enter and inserts a newline with Shift+Enter; do not copy its styling.",
        "[WCAG status messages](https://www.w3.org/WAI/WCAG21/Understanding/status-messages.html) defines announcements; do not copy its prose.",
      ),
    ),
    false,
  );
});

test("rejects absent behavior or a duplicated platform source for a user-facing ticket", () => {
  assert.equal(
    hasRequiredReferences(
      completeReferences.replace(
        "[Mattermost composer](https://github.com/mattermost/mattermost) sends with Enter and inserts a newline with Shift+Enter; do not copy its styling.",
        "Not applicable because an internal design document completely specifies this behavior.",
      ),
    ),
    false,
  );
  assert.equal(
    hasRequiredReferences(
      completeReferences.replace(
        "[HTML textarea](https://html.spec.whatwg.org/multipage/form-elements.html#the-textarea-element) and native form submission own keyboard semantics.",
        "[Mattermost composer](https://github.com/mattermost/mattermost) owns keyboard semantics.",
      ),
    ),
    false,
  );
  assert.equal(
    hasRequiredReferences(
      completeReferences.replace(
        "[HTML textarea](https://html.spec.whatwg.org/multipage/form-elements.html#the-textarea-element) and native form submission own keyboard semantics.",
        "[Mattermost keyboard docs](https://github.com/mattermost/mattermost/tree/master/docs) own keyboard semantics.",
      ),
    ),
    false,
  );
});

test("allows justified behavior absence only for non-user-facing profiles", () => {
  const internalReferences = completeReferences
    .replace("user-facing", "internal-only")
    .replace(
      "[Mattermost composer](https://github.com/mattermost/mattermost) sends with Enter and inserts a newline with Shift+Enter; do not copy its styling.",
      "Not applicable because this private refactor changes no externally observable behavior.",
    );
  assert.equal(hasRequiredReferences(internalReferences), true);
});

test("rejects contradictory extra sources against a resolved mapping", () => {
  const contradictory = localReferenceFixture(
    completeReferences.replace(
      "do not copy its styling.",
      "do not copy its styling. [Zulip](https://github.com/zulip/zulip) is selected instead; do not copy its styling.",
    ),
  );
  assert.equal(hasRequiredReferences(contradictory.raw, contradictory.ticket), false);
});

test("rejects arbitrary mapping keys for Not required artifacts", () => {
  const fixture = localReferenceFixture(
    completeReferences
      .replace("**Reference profile:** user-facing", "**Reference profile:** internal-only")
      .replace("**Reference mapping key:** Composer", "**Reference mapping key:** Arbitrary key")
      .replace(
        "[Mattermost composer](https://github.com/mattermost/mattermost) sends with Enter and inserts a newline with Shift+Enter; do not copy its styling.",
        "Not applicable because this private rename has no observable behavior.",
      ),
  );
  writeFileSync(fixture.artifact, completeArtifact.replace("**Status:** Required", "**Status:** Not required"));
  assert.equal(hasRequiredReferences(fixture.raw, fixture.ticket), false);
});

test("promotes a blocked ticket only after every blocker is done", () => {
  const tickets = [
    { trackId: "hosted-alpha", number: "01", status: "done" },
    { trackId: "hosted-alpha", number: "02", status: "complete" },
  ];
  const ticket = {
    trackId: "local-publishing",
    number: "03",
    status: "blocked",
    blockedBy: "hosted-alpha 01; hosted-alpha 02",
    referenceReady: true,
  };

  assert.deepEqual(reconcileTicket(ticket, indexTickets(tickets)), {
    status: "ready-for-agent",
    note: "All blockers done; promoted to ready-for-agent.",
  });
});

test("does not promote a blocked ticket with an incomplete reference contract", () => {
  const tickets = [{ trackId: "build", number: "01", status: "done" }];
  const ticket = {
    trackId: "build",
    number: "02",
    status: "blocked",
    blockedBy: "01",
    referenceReady: false,
  };

  assert.deepEqual(reconcileTicket(ticket, indexTickets(tickets)), {
    status: "blocked",
    note: "Reference contract incomplete; remains blocked.",
  });
});

test("re-blocks an agent-ready ticket with an incomplete reference contract", () => {
  const ticket = {
    trackId: "build",
    number: "02",
    status: "ready-for-agent",
    blockedBy: "None",
    referenceReady: false,
  };

  assert.deepEqual(reconcileTicket(ticket, new Map()), {
    status: "blocked (reference-validation)",
    note: "Reference contract incomplete; moved to reference validation.",
  });
});

test("re-blocks an agent-ready ticket with unparseable blocker metadata", () => {
  const ticket = {
    trackId: "build",
    number: "02",
    status: "ready-for-agent",
    blockedBy: "Foundation ticket",
    blockersValid: false,
    referenceReady: true,
  };

  assert.deepEqual(reconcileTicket(ticket, new Map()), {
    status: "blocked (dependency-metadata)",
    note: "Blocked-by metadata is not parseable; remains blocked.",
  });
});

test("keeps human-tandem tickets blocked when dependencies clear", () => {
  const ticket = {
    trackId: "polish",
    number: "04",
    status: "blocked — human-tandem only",
    blockedBy: "None",
  };

  assert.deepEqual(reconcileTicket(ticket, new Map()), {
    status: "blocked — human-tandem only",
    note: "Blockers satisfied; remains human-tandem only.",
  });
});

test("re-blocks an agent-ready ticket whose dependency is unfinished", () => {
  const tickets = [{ trackId: "build", number: "01", status: "in-progress" }];
  const ticket = {
    trackId: "build",
    number: "02",
    status: "ready-for-agent",
    blockedBy: "01",
    referenceReady: true,
  };

  assert.deepEqual(reconcileTicket(ticket, indexTickets(tickets)), {
    status: "blocked",
    note: "Still blocked on: build 01 (in-progress).",
  });
});
