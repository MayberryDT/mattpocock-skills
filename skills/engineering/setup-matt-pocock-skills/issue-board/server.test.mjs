import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, test } from "node:test";
import vm from "node:vm";

import {
  COLUMN_ORDER,
  buildBoard,
  columnFor,
  parseIssue,
} from "./server.mjs";

const tempDirs = [];

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((path) => rm(path, { recursive: true, force: true })),
  );
});

test("uses the left-to-right completion flow requested for local boards", () => {
  assert.deepEqual(COLUMN_ORDER, ["blocked", "open", "in-progress", "done"]);
  assert.equal(columnFor("blocked"), "blocked");
  assert.equal(columnFor("wontfix"), "blocked");
  assert.equal(columnFor("ready-for-agent"), "open");
  assert.equal(columnFor("needs-info"), "open");
  assert.equal(columnFor("in-progress"), "in-progress");
  assert.equal(columnFor("in-review"), "in-progress");
  assert.equal(columnFor("done (verified)"), "done");
});

test("parses the canonical local Markdown ticket shape", () => {
  const issue = parseIssue(`# 01 - Establish Package replication

**Status:** in-progress

**Blocked by:** None

## What to build

A self-contained tracer-bullet outcome.

## Implementation outline

1. Add the contract.
2. Exercise the complete path.

## Required implementation references

- **Reference artifact:** [Package replication references](.research/package-replication-implementation-references.md)
- **Reference mapping key:** Package replication
- **Reference profile:** user-facing
- **Use directly:** [Compatible component library](https://example.com/component) for keyboard and focus behavior.
- **Behavior reference:** [Upstream project composer](https://example.com/project) flow.
- **Platform contract:** [Native form submission](https://html.spec.whatwg.org/multipage/forms.html) and dialog focus management.
- **Prove explicitly:** Browser keyboard and focus tests.

## Acceptance criteria

- [x] Acceptance behavior
- [ ] Verification behavior

## Verification plan

- Run focused tests.

## Scope boundaries

- No unrelated migration.

## Agent notes

- Record decisions here.

## Comments

- First note
- Second note
`);

  assert.equal(issue.title, "01 - Establish Package replication");
  assert.equal(issue.what, "A self-contained tracer-bullet outcome.");
  assert.equal(issue.blockedBy, "");
  assert.equal(issue.doneCount, 1);
  assert.equal(issue.checkTotal, 2);
  assert.deepEqual(issue.outline, ["Add the contract.", "Exercise the complete path."]);
  assert.deepEqual(issue.implementationReferences, [
    "**Reference artifact:** [Package replication references](.research/package-replication-implementation-references.md)",
    "**Reference mapping key:** Package replication",
    "**Reference profile:** user-facing",
    "**Use directly:** [Compatible component library](https://example.com/component) for keyboard and focus behavior.",
    "**Behavior reference:** [Upstream project composer](https://example.com/project) flow.",
    "**Platform contract:** [Native form submission](https://html.spec.whatwg.org/multipage/forms.html) and dialog focus management.",
    "**Prove explicitly:** Browser keyboard and focus tests.",
  ]);
  assert.deepEqual(issue.verification, ["Run focused tests."]);
  assert.deepEqual(issue.scope, ["No unrelated migration."]);
  assert.deepEqual(issue.agentNotes, ["Record decisions here."]);
  assert.deepEqual(issue.comments, ["First note", "Second note"]);
});

test("setup instructions and contract require the complete local board", async () => {
  const skill = await readFile(new URL("../SKILL.md", import.meta.url), "utf8");
  const contract = await readFile(new URL("../ISSUE-BOARD-CONTRACT.md", import.meta.url), "utf8");
  const references = await readFile(new URL("../implementation-references.md", import.meta.url), "utf8");

  assert.match(skill, /Default(?: tracker| posture):? \*\*Local [Mm]arkdown\*\*/);
  assert.match(skill, /ISSUE-BOARD-CONTRACT/);
  assert.match(contract, /\*\*Use directly:\*\*/);
  assert.match(contract, /\*\*Reference artifact:\*\*/);
  assert.match(contract, /\*\*Reference mapping key:\*\*/);
  assert.match(contract, /\*\*Reference profile:\*\*/);
  assert.match(contract, /\*\*Behavior reference:\*\*/);
  assert.match(contract, /\*\*Platform contract:\*\*/);
  assert.match(contract, /\*\*Prove explicitly:\*\*/);
  assert.match(skill, /project[- ]identity|product identity/i);
  assert.match(contract, /separate tab/i);
  assert.match(contract, /collapsed by default/i);
  assert.match(contract, /0 < complete < total/);
  assert.match(contract, /before moving to the next criterion/i);
  assert.match(skill, /docs\/agents\/implementation-references\.md/);
  assert.match(skill, /Do not perform project-specific library research during setup/);
  assert.match(references, /\*\*Use directly:\*\*/);
  assert.match(references, /\*\*Behavior reference:\*\*/);
  assert.match(references, /\*\*Platform contract:\*\*/);
  assert.match(references, /\*\*Prove explicitly:\*\*/);
});

test("discovers feature tracks beneath .scratch without hard-coded project names", async () => {
  const root = await mkdtemp(join(tmpdir(), "local-issue-board-"));
  tempDirs.push(root);
  const issueDir = join(root, ".scratch", "first-feature", "issues");
  await mkdir(issueDir, { recursive: true });
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({ name: "sample-product" }),
  );
  await writeFile(
    join(root, ".scratch", "first-feature", "spec.md"),
    "# First Feature\n",
  );
  await writeFile(
    join(issueDir, "01-start.md"),
    "# 01 - Start\n\n**Status:** ready-for-agent\n",
  );

  const board = await buildBoard({ repoRoot: root });

  assert.equal(board.projectName, "sample-product");
  assert.deepEqual(board.columns.map((column) => column.title), [
    "Blocked",
    "Open",
    "In progress",
    "Done",
  ]);
  assert.equal(board.tracks[0].title, "First Feature");
  assert.equal(board.tracks[0].issues[0].path, ".scratch/first-feature/issues/01-start.md");
});

test("board page renders the fixed column order safely and refreshes live", async () => {
  const page = await readFile(new URL("./page.html", import.meta.url), "utf8");

  assert.match(page, /card-summary/);
  assert.match(page, /card\.is-open \.detail/);
  assert.match(page, /textContent/);
  assert.match(page, /fetch\("\/api\/board"/);
  assert.match(page, /setInterval\(refresh, 3000\)/);
  assert.match(page, /aria-expanded/);
  assert.match(page, /Implementation outline/);
  assert.match(page, /Required implementation references/);
  assert.match(page, /appendInlineMarkdown/);
  assert.match(page, /document\.createElement\("a"\)/);
  assert.match(page, /link\.href = href/);
  assert.match(page, /Recent notes/);
  assert.match(page, /openIds/);
  assert.match(page, /prefers-reduced-motion/);
});

test("board starts on the first issue track without an aggregate All tracks control", async () => {
  const page = await readFile(new URL("./page.html", import.meta.url), "utf8");
  const script = page.match(/<script>([\s\S]*?)<\/script>/)?.[1];
  assert.ok(script, "board page should contain its runtime script");

  class FakeNode {
    constructor(tag = "div") {
      this.tag = tag;
      this.children = [];
      this.dataset = {};
      this.attributes = {};
      this.textContent = "";
      this.className = "";
    }
    append(...children) { this.children.push(...children); }
    replaceChildren(...children) { this.children = [...children]; }
    setAttribute(name, value) { this.attributes[name] = value; }
    addEventListener() {}
  }

  const nodes = {
    "#project": new FakeNode(),
    "#mark": new FakeNode(),
    "#live": new FakeNode(),
    "#tracks": new FakeNode("nav"),
    "#board": new FakeNode("main"),
  };
  const boardPayload = {
    projectName: "Sample Product",
    generatedAt: "2026-08-19T18:00:00.000Z",
    counts: { total: 2, blocked: 1, open: 1, inProgress: 0, done: 0 },
    columns: [
      { id: "blocked", title: "Blocked" },
      { id: "open", title: "Open" },
      { id: "in-progress", title: "In progress" },
      { id: "done", title: "Done" },
    ],
    tracks: [
      { id: "reports", title: "Trail reports", issues: [{ id: "01-report", title: "01 - Report issue", column: "open", status: "ready-for-agent", doneCount: 0, checkTotal: 1, checks: [{ done: false, text: "Works" }], outline: ["Build it"], comments: ["Created"], mtime: "2026-08-19T18:00:00.000Z", path: ".scratch/reports/issues/01-report.md" }] },
      { id: "hosts", title: "Host work", issues: [{ id: "01-host", title: "01 - Host issue", column: "blocked", status: "blocked", doneCount: 0, checkTotal: 1, checks: [] }] },
    ],
  };
  const context = {
    document: {
      title: "",
      querySelector: (selector) => nodes[selector],
      createElement: (tag) => new FakeNode(tag),
      createTextNode: (text) => Object.assign(new FakeNode("#text"), { textContent: text }),
    },
    fetch: async () => ({ ok: true, json: async () => boardPayload }),
    setInterval: () => 0,
    Date,
    console,
  };

  vm.runInNewContext(script, context);
  await new Promise((resolve) => setImmediate(resolve));

  assert.deepEqual(nodes["#tracks"].children.map((node) => node.children[0].textContent), [
    "Trail reports",
    "Host work",
  ]);
  assert.equal(nodes["#tracks"].children[0].attributes["aria-selected"], "true");
  function collectText(node) {
    return [node.textContent, ...node.children.flatMap(collectText)].filter(Boolean);
  }
  const renderedCardTitles = collectText(nodes["#board"]);
  assert.ok(renderedCardTitles.includes("Report issue"));
  assert.ok(!renderedCardTitles.includes("Host issue"));
  assert.equal(nodes["#project"].textContent, "Sample Product");
  assert.equal(context.document.title, "Sample Product Issue Board");
});
