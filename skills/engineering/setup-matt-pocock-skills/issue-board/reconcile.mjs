#!/usr/bin/env node

import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const DEFAULT_REPO_ROOT = resolve(scriptDir, "../..");

function statusHead(status) {
  return String(status || "").split("(")[0].trim().toLowerCase();
}

function isDone(status) {
  return /^(done|complete|completed)$/.test(statusHead(status));
}

function isHumanTandem(status) {
  return /human[-\s]?tandem/i.test(status || "");
}

function key(trackId, number) {
  return `${trackId}:${String(number).toLowerCase()}`;
}

export function parseBlockers(blockedBy, defaultTrackId) {
  const text = String(blockedBy || "").trim();
  if (!text || /^(none|n\/a|—|-)$/i.test(text)) return [];

  return text
    .split(/[;,]/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const match = part.match(/^(?:(.+?)\s+)?(\d+[a-z]?)\b/i);
      if (!match) return null;
      return {
        trackId: (match[1] || defaultTrackId)
          .trim()
          .toLowerCase()
          .replace(/\s+/g, "-"),
        number: match[2].toLowerCase(),
      };
    })
    .filter(Boolean);
}

export function indexTickets(tickets) {
  return new Map(tickets.map((ticket) => [key(ticket.trackId, ticket.number), ticket]));
}

export function reconcileTicket(ticket, byKey) {
  const blockers = parseBlockers(ticket.blockedBy, ticket.trackId);
  const remaining = blockers
    .map((blocker) => ({ blocker, ticket: byKey.get(key(blocker.trackId, blocker.number)) }))
    .filter(({ ticket: dependency }) => !dependency || !isDone(dependency.status));

  if (isHumanTandem(ticket.status)) {
    return {
      status: ticket.status,
      note: remaining.length
        ? `Still blocked on: ${remaining
            .map(({ blocker, ticket: dependency }) =>
              `${blocker.trackId} ${blocker.number} (${statusHead(dependency?.status) || "missing"})`,
            )
            .join("; ")}.`
        : "Blockers satisfied; remains human-tandem only.",
    };
  }

  if (remaining.length) {
    return {
      status: "blocked",
      note: `Still blocked on: ${remaining
        .map(({ blocker, ticket: dependency }) =>
          `${blocker.trackId} ${blocker.number} (${statusHead(dependency?.status) || "missing"})`,
        )
        .join("; ")}.`,
    };
  }

  if (blockers.length && /^block/.test(statusHead(ticket.status))) {
    return {
      status: "ready-for-agent",
      note: "All blockers done; promoted to ready-for-agent.",
    };
  }

  return { status: ticket.status, note: "No frontier change needed." };
}

function parseTicket(raw, trackId, path) {
  const lines = raw.split(/\r?\n/);
  const title = lines.find((line) => /^#\s+/.test(line)) || "";
  const number =
    title.match(/^#\s*(\d+[a-z]?)\b/i)?.[1]?.toLowerCase() ||
    basename(path).match(/^(\d+[a-z]?)/i)?.[1]?.toLowerCase() ||
    "";
  const statusIndex = lines.findIndex((line) => /^\*\*Status:\*\*/i.test(line));
  const blockedIndex = lines.findIndex((line) => /^\*\*Blocked by:\*\*/i.test(line));
  const status = statusIndex >= 0 ? lines[statusIndex].replace(/^\*\*Status:\*\*\s*/i, "").trim() : "needs-triage";
  const blockedBy = blockedIndex >= 0 ? lines[blockedIndex].replace(/^\*\*Blocked by:\*\*\s*/i, "").trim() : "None";
  return { trackId, number, status, blockedBy, path, lines, statusIndex };
}

async function discoverTickets(repoRoot) {
  const scratch = join(repoRoot, ".scratch");
  let tracks = [];
  try {
    tracks = await readdir(scratch, { withFileTypes: true });
  } catch {
    return [];
  }

  const tickets = [];
  for (const track of tracks.filter((entry) => entry.isDirectory())) {
    const issuesDir = join(scratch, track.name, "issues");
    try {
      if (!(await stat(issuesDir)).isDirectory()) continue;
    } catch {
      continue;
    }
    const names = (await readdir(issuesDir))
      .filter((name) => name.endsWith(".md"))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    for (const name of names) {
      const path = join(issuesDir, name);
      tickets.push(parseTicket(await readFile(path, "utf8"), track.name, path));
    }
  }
  return tickets;
}

function applyResult(ticket, result, today) {
  let lines = [...ticket.lines];
  if (result.status !== ticket.status) {
    if (ticket.statusIndex >= 0) {
      lines[ticket.statusIndex] = `**Status:** ${result.status}`;
    } else {
      lines.splice(1, 0, "", `**Status:** ${result.status}`);
    }
  }

  let commentsIndex = lines.findIndex((line) => /^##\s+Comments\s*$/i.test(line));
  if (commentsIndex < 0) {
    if (lines.at(-1) !== "") lines.push("");
    lines.push("## Comments", "");
    commentsIndex = lines.length - 2;
  }
  const marker = "frontier-reconcile";
  const comment = `- ${today} — ${marker}: ${result.note}`;
  const priorIndex = lines.findIndex(
    (line, index) => index > commentsIndex && line.includes(marker),
  );
  if (priorIndex >= 0) lines[priorIndex] = comment;
  else lines.push(comment, "");
  return `${lines.join("\n").replace(/\n+$/, "")}\n`;
}

export async function reconcile(options = {}) {
  const repoRoot = resolve(options.repoRoot || DEFAULT_REPO_ROOT);
  const apply = Boolean(options.apply);
  const today = options.today || new Date().toISOString().slice(0, 10);
  const tickets = await discoverTickets(repoRoot);
  const byKey = indexTickets(tickets);
  const changes = [];

  for (const ticket of tickets) {
    const result = reconcileTicket(ticket, byKey);
    if (result.status === ticket.status && result.note === "No frontier change needed.") continue;
    changes.push({ ticket, result });
    if (apply) await writeFile(ticket.path, applyResult(ticket, result, today), "utf8");
  }
  return changes;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const apply = process.argv.includes("--apply");
  const changes = await reconcile({ apply });
  console.log(apply ? "Applied frontier reconciliation." : "Frontier reconciliation dry-run.");
  if (!changes.length) console.log("No changes needed.");
  for (const { ticket, result } of changes) {
    console.log(`${ticket.trackId} ${ticket.number}: ${ticket.status} → ${result.status} — ${result.note}`);
  }
  if (!apply && changes.length) console.log("Re-run with --apply to write Markdown.");
}
