import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, test } from "node:test";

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

**What to build:** A self-contained tracer-bullet outcome.

**Blocked by:** None

**Status:** in-progress

- [x] Acceptance behavior
- [ ] Verification behavior

## Comments

- First note
- Second note
`);

  assert.equal(issue.title, "01 - Establish Package replication");
  assert.equal(issue.what, "A self-contained tracer-bullet outcome.");
  assert.equal(issue.blockedBy, "");
  assert.equal(issue.doneCount, 1);
  assert.equal(issue.checkTotal, 2);
  assert.deepEqual(issue.comments, ["First note", "Second note"]);
});

test("discovers feature tracks beneath .scratch without hard-coded project names", async () => {
  const root = await mkdtemp(join(tmpdir(), "local-issue-board-"));
  tempDirs.push(root);
  const issueDir = join(root, ".scratch", "first-feature", "issues");
  await mkdir(issueDir, { recursive: true });
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({ name: "trail-commons" }),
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

  assert.equal(board.projectName, "trail-commons");
  assert.deepEqual(board.columns.map((column) => column.title), [
    "Blocked",
    "Open",
    "In progress",
    "Done",
  ]);
  assert.equal(board.tracks[0].title, "First Feature");
  assert.equal(board.tracks[0].issues[0].path, ".scratch/first-feature/issues/01-start.md");
});

test("setup instructions make the local board the default and preserve upstream updates", async () => {
  const skill = await readFile(new URL("../SKILL.md", import.meta.url), "utf8");

  assert.match(skill, /Default(?: tracker| posture):? \*\*Local [Mm]arkdown\*\*/);
  assert.match(skill, /Blocked.*Open.*In progress.*Done/s);
  assert.match(skill, /issues:reconcile/);
  assert.match(skill, /user-level systemd/i);
  assert.match(skill, /maintained fork/i);
});

test("board page renders the fixed column order safely and refreshes live", async () => {
  const page = await readFile(new URL("./page.html", import.meta.url), "utf8");

  assert.match(page, /Blocked.*Open.*In progress.*Done/s);
  assert.match(page, /textContent/);
  assert.match(page, /fetch\("\/api\/board"/);
  assert.match(page, /setInterval\(refresh, 3000\)/);
  assert.match(page, /prefers-reduced-motion/);
});
