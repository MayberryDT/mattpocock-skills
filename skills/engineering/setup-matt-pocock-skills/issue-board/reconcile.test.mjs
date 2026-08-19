import assert from "node:assert/strict";
import { test } from "node:test";

import {
  indexTickets,
  parseBlockers,
  reconcileTicket,
} from "./reconcile.mjs";

test("parses same-track and qualified blockers", () => {
  assert.deepEqual(parseBlockers("01; hosted-alpha 03", "local-publishing"), [
    { trackId: "local-publishing", number: "01" },
    { trackId: "hosted-alpha", number: "03" },
  ]);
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
  };

  assert.deepEqual(reconcileTicket(ticket, indexTickets(tickets)), {
    status: "ready-for-agent",
    note: "All blockers done; promoted to ready-for-agent.",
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
  };

  assert.deepEqual(reconcileTicket(ticket, indexTickets(tickets)), {
    status: "blocked",
    note: "Still blocked on: build 01 (in-progress).",
  });
});
