#!/usr/bin/env node

import { createServer } from "node:http";
import { readdir, readFile, stat } from "node:fs/promises";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const DEFAULT_REPO_ROOT = resolve(scriptDir, "../..");
const DEFAULT_PAGE_PATH = join(scriptDir, "page.html");

export const COLUMN_ORDER = ["blocked", "open", "in-progress", "done"];

const COLUMN_META = {
  blocked: { id: "blocked", title: "Blocked" },
  open: { id: "open", title: "Open" },
  "in-progress": { id: "in-progress", title: "In progress" },
  done: { id: "done", title: "Done" },
};

export function parseIssue(text) {
  const lines = text.split(/\r?\n/);
  const title =
    lines.find((line) => line.startsWith("# "))?.replace(/^#\s+/, "").trim() ||
    "Untitled";
  let status = "";
  let blockedBy = "";
  let inlineWhat = "";

  for (const line of lines.slice(0, 50)) {
    const statusMatch = line.match(/^\*\*Status:\*\*\s*(.+)\s*$/i);
    if (statusMatch) status = statusMatch[1].trim();
    const blockedMatch = line.match(/^\*\*Blocked by:\*\*\s*(.+)\s*$/i);
    if (blockedMatch) blockedBy = blockedMatch[1].trim();
    const whatMatch = line.match(/^\*\*What to build:\*\*\s*(.+)\s*$/i);
    if (whatMatch) inlineWhat = whatMatch[1].trim();
  }

  function section(name) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const start = lines.findIndex((line) =>
      new RegExp(`^##\\s+${escaped}\\s*$`, "i").test(line),
    );
    if (start < 0) return [];
    const body = [];
    for (const line of lines.slice(start + 1)) {
      if (/^##\s+/.test(line)) break;
      body.push(line);
    }
    while (!body[0]?.trim()) body.shift();
    while (!body.at(-1)?.trim()) body.pop();
    return body;
  }

  function prose(name) {
    return section(name)
      .map((line) => line.trim())
      .filter(Boolean)
      .join("\n");
  }

  function list(name) {
    return section(name)
      .map((line) =>
        line
          .trim()
          .replace(/^[-*]\s+/, "")
          .replace(/^\d+[.)]\s+/, ""),
      )
      .filter((line) => line && !/^\[[ xX]\]/.test(line));
  }

  const checks = [...text.matchAll(/^- \[([ xX])\]\s+(.+)$/gm)].map((match) => ({
    done: match[1].toLowerCase() === "x",
    text: match[2].trim(),
  }));
  const comments = section("Comments")
    .map((line) => line.match(/^[-*]\s+(.+)$/)?.[1]?.trim())
    .filter(Boolean);

  return {
    title,
    status: status || "needs-triage",
    blockedBy: /^(none|n\/a|—|-)$/i.test(blockedBy) ? "" : blockedBy,
    what: inlineWhat || prose("What to build"),
    outline: list("Implementation outline"),
    implementationReferences: list("Required implementation references"),
    verification: list("Verification plan"),
    scope: list("Scope boundaries"),
    agentNotes: list("Agent notes"),
    checks,
    doneCount: checks.filter((check) => check.done).length,
    checkTotal: checks.length,
    comments: comments.slice(-6),
  };
}

export function columnFor(status) {
  const head = String(status || "")
    .split("(")[0]
    .trim()
    .toLowerCase();
  if (/^(done|complete|completed)$/.test(head)) return "done";
  if (/in[-\s]?progress|doing|active|in[-\s]?review|ready-for-qa|human[-\s]?qa/.test(head)) {
    return "in-progress";
  }
  if (/^(ready|ready-for-agent|ready-for-human|todo|backlog|needs-triage|needs-info)$/.test(head)) {
    return "open";
  }
  return "blocked";
}

function humanize(value) {
  return value
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

async function readFirstHeading(path, fallback) {
  try {
    const text = await readFile(path, "utf8");
    return text.match(/^#\s+(.+)$/m)?.[1]?.trim() || fallback;
  } catch {
    return fallback;
  }
}

async function discoverTracks(repoRoot) {
  const scratch = join(repoRoot, ".scratch");
  let entries = [];
  try {
    entries = await readdir(scratch, { withFileTypes: true });
  } catch {
    return [];
  }

  const tracks = [];
  for (const entry of entries.filter((item) => item.isDirectory())) {
    const root = join(scratch, entry.name);
    const issuesDir = join(root, "issues");
    try {
      if (!(await stat(issuesDir)).isDirectory()) continue;
    } catch {
      continue;
    }
    tracks.push({
      id: entry.name,
      title: await readFirstHeading(join(root, "spec.md"), humanize(entry.name)),
      dir: issuesDir,
    });
  }
  return tracks.sort((a, b) => a.title.localeCompare(b.title));
}

async function loadTrack(track, repoRoot) {
  let names = [];
  try {
    names = (await readdir(track.dir))
      .filter((name) => name.endsWith(".md"))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  } catch {
    return { id: track.id, title: track.title, issues: [] };
  }

  const issues = [];
  for (const name of names) {
    const path = join(track.dir, name);
    const parsed = parseIssue(await readFile(path, "utf8"));
    issues.push({
      id: basename(name, ".md"),
      file: name,
      path: relative(repoRoot, path).split("\\").join("/"),
      mtime: (await stat(path)).mtime.toISOString(),
      column: columnFor(parsed.status),
      ...parsed,
    });
  }
  return { id: track.id, title: track.title, issues };
}

async function projectName(repoRoot) {
  try {
    const pkg = JSON.parse(await readFile(join(repoRoot, "package.json"), "utf8"));
    if (pkg.name) return pkg.name;
  } catch {
    // Fall back to the checkout directory.
  }
  return basename(repoRoot);
}

export async function buildBoard(options = {}) {
  const repoRoot = resolve(options.repoRoot || DEFAULT_REPO_ROOT);
  const tracksConfig = options.tracks || (await discoverTracks(repoRoot));
  const tracks = [];
  for (const track of tracksConfig) tracks.push(await loadTrack(track, repoRoot));
  const all = tracks.flatMap((track) => track.issues);

  return {
    generatedAt: new Date().toISOString(),
    projectName: await projectName(repoRoot),
    counts: {
      total: all.length,
      blocked: all.filter((issue) => issue.column === "blocked").length,
      open: all.filter((issue) => issue.column === "open").length,
      inProgress: all.filter((issue) => issue.column === "in-progress").length,
      done: all.filter((issue) => issue.column === "done").length,
    },
    columns: COLUMN_ORDER.map((id) => COLUMN_META[id]),
    tracks,
  };
}

export function createIssueBoardServer(options = {}) {
  const repoRoot = resolve(options.repoRoot || DEFAULT_REPO_ROOT);
  const pagePath = options.pagePath || DEFAULT_PAGE_PATH;
  return createServer(async (request, response) => {
    const url = new URL(request.url || "/", "http://localhost");
    try {
      if (url.pathname === "/api/board" || url.pathname === "/api/board.json") {
        const board = await buildBoard({ repoRoot, tracks: options.tracks });
        response.writeHead(200, {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store",
        });
        response.end(JSON.stringify(board));
        return;
      }
      if (url.pathname === "/" || url.pathname === "/index.html") {
        response.writeHead(200, {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "no-store",
        });
        response.end(await readFile(pagePath, "utf8"));
        return;
      }
      if (url.pathname === "/health") {
        response.writeHead(200, { "content-type": "application/json; charset=utf-8" });
        response.end(JSON.stringify({ ok: true }));
        return;
      }
      response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      response.end("Not found\n");
    } catch (error) {
      console.error("issue-board error:", error);
      response.writeHead(500, { "content-type": "application/json; charset=utf-8" });
      response.end(JSON.stringify({ error: "issue_board_unavailable" }));
    }
  });
}

function flag(name, fallback) {
  const index = process.argv.indexOf(name);
  return index === -1 ? fallback : process.argv[index + 1] || fallback;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const host = flag("--host", "0.0.0.0");
  const port = Number(flag("--port", "3950"));
  const server = createIssueBoardServer();
  server.listen(port, host, () => {
    console.log(`Local Markdown issue board: http://${host}:${port}/`);
  });
}
