#!/usr/bin/env node

import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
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

function sectionBody(raw, heading) {
  const match = String(raw).match(
    new RegExp(`^##\\s+${heading}\\s*$([\\s\\S]*?)(?=^##\\s+|(?![\\s\\S]))`, "im"),
  );
  return match?.[1] || "";
}

function fieldValue(section, label) {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return (
    section.match(new RegExp(`^-\\s+\\*\\*${escaped}:\\*\\*\\s*(.+)$`, "im"))?.[1]?.trim() || ""
  );
}

function hollow(value) {
  return !value || /^(?:-|\u2014|tbd|todo|unknown|none|n\/a)[.!?:;\s]*$/i.test(value);
}

function explainedAbsence(value) {
  const match = value.match(/^(?:none|n\/a|not required|not applicable)\b[\s:;,.()\-]*(.*)$/i);
  if (!match) return true;
  return match[1].trim().split(/\s+/).filter(Boolean).length >= 3;
}

function isAbsence(value) {
  return /^(?:none|n\/a|not required|not applicable)\b/i.test(value);
}

function hasExternalMarkdownLink(value) {
  return /\[[^\]]+\]\(https?:\/\/[^)\s]+\)/i.test(value);
}

const referenceProfiles = new Set(["user-facing", "integration-or-mechanism", "internal-only"]);
const sourceRepositoryHosts = new Set([
  "github.com",
  "gitlab.com",
  "codeberg.org",
  "bitbucket.org",
  "git.sr.ht",
]);

function markdownUrls(value) {
  return [...String(value).matchAll(/\[[^\]]+\]\((https?:\/\/[^)\s]+)\)/gi)].map(
    (match) => match[1],
  );
}

function isPublicUrl(value) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase().replace(/\.$/, "");
    if (!["http:", "https:"].includes(url.protocol)) return false;
    if (
      host === "localhost" ||
      host.endsWith(".localhost") ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      host.endsWith(".ts.net") ||
      /^(?:10\.|127\.|169\.254\.|192\.168\.|100\.(?:6[4-9]|[78]\d|9\d|1[01]\d|12[0-7])\.)/.test(host) ||
      /^172\.(?:1[6-9]|2\d|3[01])\./.test(host)
    )
      return false;
    return host.includes(".");
  } catch {
    return false;
  }
}

function publicMarkdownUrls(value) {
  return markdownUrls(value).filter(isPublicUrl);
}

function sourceIdentity(value) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase().replace(/\.$/, "");
    const parts = url.pathname.split("/").filter(Boolean);
    if (sourceRepositoryHosts.has(host) && parts.length >= 2)
      return `${host}/${parts.slice(0, 2).join("/").toLowerCase()}`;
    return `${host}${url.pathname.replace(/\/$/, "").toLowerCase() || "/"}`;
  } catch {
    return "";
  }
}

function sourceIdentities(value) {
  return new Set(publicMarkdownUrls(value).map(sourceIdentity).filter(Boolean));
}

function equalSets(left, right) {
  return left.size === right.size && [...left].every((value) => right.has(value));
}

function carriesSource(mappedUrl, ticketValue) {
  try {
    const mapped = new URL(mappedUrl);
    const mappedPath = mapped.pathname.replace(/\/$/, "");
    return publicMarkdownUrls(ticketValue).some((candidateValue) => {
      const candidate = new URL(candidateValue);
      const candidatePath = candidate.pathname.replace(/\/$/, "");
      return (
        candidate.protocol === mapped.protocol &&
        candidate.hostname.toLowerCase() === mapped.hostname.toLowerCase() &&
        (candidatePath === mappedPath || candidatePath.startsWith(`${mappedPath}/`))
      );
    });
  } catch {
    return false;
  }
}

function isSourceRepositoryUrl(value) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase().replace(/\.$/, "");
    const parts = url.pathname.split("/").filter(Boolean);
    if (!sourceRepositoryHosts.has(host) || parts.length < 2 || !isPublicUrl(value)) return false;
    if (
      host === "github.com" &&
      new Set([
        "about",
        "collections",
        "customer-stories",
        "enterprise",
        "features",
        "marketplace",
        "orgs",
        "search",
        "settings",
        "sponsors",
        "topics",
      ]).has(parts[0].toLowerCase())
    )
      return false;
    return true;
  } catch {
    return false;
  }
}

function artifactTarget(value) {
  return value.match(/\[[^\]]+\]\(([^)]+)\)/)?.[1] || value.trim().replace(/^`|`$/g, "");
}

function resolvedLocalArtifact(value, ticketPath) {
  const target = artifactTarget(value);
  if (/^https?:\/\//i.test(target)) return null;
  const relative = resolve(target);
  const ticketDir = dirname(resolve(ticketPath));
  const bases = [process.cwd(), ticketDir];
  for (let current = ticketDir; dirname(current) !== current; current = dirname(current)) {
    bases.push(current);
  }
  const candidates = target.startsWith("/")
    ? [resolve(target)]
    : [relative, ...bases.map((base) => resolve(base, target))];
  const artifactPath = candidates.find((candidate) => existsSync(candidate));
  if (!artifactPath) return null;
  const artifact = readFileSync(artifactPath, "utf8");
  const valid = ["Applicability", "Verdict", "Concern inventory", "Provenance"].every(
    (heading) => sectionBody(artifact, heading).trim().split(/\s+/).length >= 3,
  );
  return valid ? { artifact, artifactPath } : null;
}

function tableRows(body) {
  const lines = String(body)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.startsWith("|"));
  const separator = lines.findIndex((line) => /^\|?[\s:|-]+\|?$/.test(line));
  if (separator < 0) return [];
  return lines.slice(separator + 1).map((line) =>
    line
      .replace(/^\||\|$/g, "")
      .split("|")
      .map((cell) => cell.trim()),
  );
}

function artifactStatus(raw) {
  return fieldValue(sectionBody(raw, "Applicability"), "Status").toLowerCase();
}

function matchesArtifactMapping(artifact, mappingKey, profile, values) {
  const status = artifactStatus(artifact);
  if (status === "not required")
    return profile === "internal-only" && isAbsence(mappingKey) && explainedAbsence(mappingKey);
  if (status !== "required" || isAbsence(mappingKey) || profile === "internal-only") return false;

  const requiredHeadings = [
    "Selected implementation references",
    "Behavior precedents",
    "Platform contracts",
    "Evaluated but not selected",
    "Ownership boundaries",
    "Ticket mapping",
  ];
  if (requiredHeadings.some((heading) => sectionBody(artifact, heading).trim().split(/\s+/).length < 3))
    return false;
  if (fieldValue(sectionBody(artifact, "Provenance"), "Source verification").split(/\s+/).length < 3)
    return false;

  const rows = tableRows(sectionBody(artifact, "Ticket mapping"));
  const matches = rows.filter(
    (cells) => cells.length >= 6 && cells[0].toLowerCase() === mappingKey.toLowerCase(),
  );
  if (matches.length !== 1) return false;
  const mapped = matches[0];
  if (mapped[1].toLowerCase() !== profile) return false;

  const researchSections = {
    "Use directly": sourceIdentities(sectionBody(artifact, "Selected implementation references")),
    "Behavior reference": sourceIdentities(sectionBody(artifact, "Behavior precedents")),
    "Platform contract": sourceIdentities(sectionBody(artifact, "Platform contracts")),
  };

  for (const [index, label] of [
    [2, "Use directly"],
    [3, "Behavior reference"],
    [4, "Platform contract"],
  ]) {
    if (isAbsence(mapped[index])) {
      if (!isAbsence(values[label]) || !explainedAbsence(values[label])) return false;
      continue;
    }
    const mappedSources = sourceIdentities(mapped[index]);
    if (![...mappedSources].every((source) => researchSections[label].has(source))) return false;
    if (!equalSets(mappedSources, sourceIdentities(values[label]))) return false;
  }
  if (!values["Prove explicitly"].toLowerCase().includes(mapped[5].toLowerCase())) return false;
  return true;
}

export function hasRequiredReferences(raw, ticketPath) {
  const section = sectionBody(raw, "Required implementation references");
  if (!section) return false;

  const artifact = fieldValue(section, "Reference artifact");
  if (hollow(artifact) || !/(?:\.md\b|https?:\/\/)/i.test(artifact)) return false;
  if (!/\[[^\]]+\]\([^)]+\)/.test(artifact)) return false;
  const resolvedArtifact = ticketPath ? resolvedLocalArtifact(artifact, ticketPath) : null;
  if (ticketPath && !resolvedArtifact) return false;

  const mappingKey = fieldValue(section, "Reference mapping key");
  if (hollow(mappingKey) || !explainedAbsence(mappingKey)) return false;

  const profile = fieldValue(section, "Reference profile").toLowerCase();
  if (!referenceProfiles.has(profile)) return false;

  const values = {};
  for (const label of ["Use directly", "Behavior reference", "Platform contract"]) {
    const value = fieldValue(section, label);
    values[label] = value;
    if (hollow(value) || !explainedAbsence(value)) return false;
    if (!isAbsence(value) && (!hasExternalMarkdownLink(value) || !publicMarkdownUrls(value).length))
      return false;
  }

  const behavior = values["Behavior reference"];
  const platform = values["Platform contract"];
  if (["user-facing", "integration-or-mechanism"].includes(profile)) {
    if (isAbsence(behavior)) return false;
    if (!markdownUrls(behavior).some(isSourceRepositoryUrl)) return false;
  }
  if (
    !isAbsence(values["Use directly"]) &&
    (!/\b(?:v?\d+(?:\.\d+)*|version|major|minor|compatib|current stable|stable)\b/i.test(values["Use directly"]) ||
      !/\b(?:owns?|ownership|boundary|responsib)\w*\b/i.test(values["Use directly"]))
  )
    return false;
  if (
    !isAbsence(behavior) &&
    !/\b(?:do not|don't|must not|never)\s+copy\b/i.test(behavior)
  )
    return false;
  const behaviorSources = sourceIdentities(behavior);
  const platformSources = sourceIdentities(platform);
  if ([...behaviorSources].some((source) => platformSources.has(source))) return false;

  const proof = fieldValue(section, "Prove explicitly");
  values["Prove explicitly"] = proof;
  if (
    hollow(proof) ||
    /\b(?:defer(?:red)?|later|skip|omit|waive|delay|postpone|pending|eventually|future)\b/i.test(proof) ||
    /\b(?:until|after)\s+(?:launch|release|later)\b/i.test(proof) ||
    /\bwithout\s+(?:verification|evidence|proof|tests?)\b/i.test(proof)
  )
    return false;
  if (/^(?:none|n\/a|not required)\b/i.test(proof)) return false;
  if (
    resolvedArtifact &&
    !matchesArtifactMapping(resolvedArtifact.artifact, mappingKey, profile, values)
  )
    return false;
  return true;
}

export function parseBlockers(blockedBy, defaultTrackId) {
  const text = String(blockedBy || "").trim();
  if (!text || /^(?:none|n\/a)\b/i.test(text) || /^(?:\u2014|-)$/i.test(text)) return [];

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

export function blockersAreParseable(blockedBy, defaultTrackId) {
  const text = String(blockedBy || "").trim();
  if (!text || /^(?:none|n\/a)\b/i.test(text) || /^(?:\u2014|-)$/i.test(text)) return true;
  const parts = text.split(/[;,]/).map((part) => part.trim()).filter(Boolean);
  return parseBlockers(blockedBy, defaultTrackId).length === parts.length;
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

  if (ticket.blockersValid === false) {
    return {
      status: "blocked (dependency-metadata)",
      note: "Blocked-by metadata is not parseable; remains blocked.",
    };
  }

  if (/^ready-for-agent$/.test(statusHead(ticket.status)) && !ticket.referenceReady) {
    return {
      status: "blocked (reference-validation)",
      note: "Reference contract incomplete; moved to reference validation.",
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
    if (!ticket.referenceReady) {
      return {
        status: "blocked",
        note: "Reference contract incomplete; remains blocked.",
      };
    }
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
  return {
    trackId,
    number,
    status,
    blockedBy,
    blockersValid: blockersAreParseable(blockedBy, trackId),
    referenceReady: hasRequiredReferences(raw, path),
    path,
    lines,
    statusIndex,
  };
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
