---
name: setup-matt-pocock-skills
description: "Use when configuring a repository before its first engineering-skill workflow or when changing its tracker, local Markdown issue board, triage vocabulary, domain-doc layout, or implementation-reference policy."
disable-model-invocation: true
---

# Setup Matt Pocock's Skills

Scaffold the per-repo configuration that the engineering skills assume:

- **Issue tracker**: where issues live (Local Markdown by default unless the user explicitly says otherwise)
- **Issue board**: a project-branded, live, read-only view of Local Markdown with normalized expandable tickets and dependency-frontier reconciliation
- **Triage labels**: the strings used for the five canonical triage roles
- **Domain docs**: where `CONTEXT.md` and ADRs live, and the consumer rules for reading them
- **Implementation references**: where proven-library research lives and how specs, tickets, implementation, and review consume it

This is a prompt-driven skill, not a deterministic script. Explore, present what you found, confirm with the user, then write.

## Process

### 1. Explore

Look at the current repo to understand its starting state. Read whatever exists; don't assume:

- `git remote -v` and `.git/config`: is this a GitHub repo? Which one?
- `AGENTS.md` and `CLAUDE.md` at the repo root: does either exist? Is there already an `## Agent skills` section in either?
- `CONTEXT.md` and `CONTEXT-MAP.md` at the repo root
- `docs/adr/` and any `src/*/docs/adr/` directories
- `docs/agents/`: does this skill's prior output already exist?
- `.research/` and any implementation-reference reports already linked from specs or tickets
- `.scratch/`: a sign that a local-markdown issue tracker convention is already in use
- `scripts/issue-board/`, package scripts named `issues:*`, and user services named `*-issue-board.service`
- Is the `triage` skill installed? (a `triage` skill folder alongside this one, or `triage` in your available skills.) This decides whether Section B runs at all.
- Monorepo signals: a `pnpm-workspace.yaml`, a `workspaces` field in `package.json`, or a populated `packages/*` with its own `src/`. These are present only in a genuinely large multi-package repo; their absence means single-context, which is almost every repo.

### 2. Present findings and ask

Summarise what's present and what's missing. Then take the sections in order. One section, one answer, then the next.

Lead each section with the recommended answer so the user can accept it in a word. Give a one-line explainer only when the choice genuinely branches; skip the section entirely when exploration already settled it (Section B when `triage` isn't installed, Section C when there's no monorepo).

**Section A: Issue tracker.**

> Explainer: The "issue tracker" is where issues live for this repo. Skills like `to-tickets`, `triage`, and `to-spec` read from and write to it. They need to know whether to call `gh issue create`, write a markdown file under `.scratch/`, or follow some other workflow you describe. Pick the place you actually track work for this repo.

Default tracker: **Local Markdown**. Select it without asking unless the user explicitly requests another tracker or prior `docs/agents/issue-tracker.md` configuration should be preserved. A GitHub or GitLab remote does not override this default.

When the user asks for alternatives, offer:

- **GitHub**: issues live in the repo's GitHub Issues (uses the `gh` CLI)
- **GitLab**: issues live in the repo's GitLab Issues (uses the [`glab`](https://gitlab.com/gitlab-org/cli) CLI)
- **Local markdown**: issues live as files under `.scratch/<feature>/` in this repo (good for solo projects or repos without a remote)
- **Other** (Jira, Linear, etc.): ask the user to describe the workflow in one paragraph; the skill will record it as freeform prose

Record the choice in `docs/agents/issue-tracker.md`. The GitHub and GitLab templates carry a "PRs as a request surface" flag, defaulted **off**. Leave it off and don't raise it: a user who wants external PRs in the triage queue can flip the flag in the file later.

When Local Markdown is selected, the live issue board is part of the tracker, not an optional follow-up. Its fixed column order is:

`Blocked` → `Open` → `In progress` → `Done`

There is no `Other` column. Unknown, deferred, held, cancelled, and `wontfix` statuses belong in `Blocked`. `in-review` remains in `In progress` until the ticket is genuinely done.

When Local Markdown is selected, read and apply the full [`ISSUE-BOARD-CONTRACT.md`](./ISSUE-BOARD-CONTRACT.md). It defines the tabbed/collapsible interaction, normalized ticket mini-plan, project-identity adaptation, live checklist telemetry, and verification gate. The contract and its executable [`issue-board/`](./issue-board/) scaffold are one required tracker deliverable.

**Section B: Triage label vocabulary.** Skip this section entirely if the `triage` skill isn't installed (exploration told you), since an uninstalled skill needs no labels.

If it is installed, ask exactly one question:

> Do you want to keep the default triage labels? (recommended: **yes**)

The defaults are the five canonical roles, each label string equal to its name: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. On **yes**, write them as-is. Only if the user says no, usually because their tracker already uses other names (e.g. `bug:triage` for `needs-triage`), collect the overrides so `triage` applies existing labels instead of creating duplicates.

**Section C: Domain docs.** Default to **single-context** (one `CONTEXT.md` + `docs/adr/` at the repo root). This fits almost every repo; write it without asking.

Offer **multi-context** (a root `CONTEXT-MAP.md` pointing to per-context `CONTEXT.md` files) only when exploration found monorepo signals. Then confirm which layout they want.

### 3. Confirm and edit

Show the user a draft of:

- The `## Agent skills` block to add to whichever of `CLAUDE.md` / `AGENTS.md` is being edited (see step 4 for selection rules)
- The contents of `docs/agents/issue-tracker.md`, `docs/agents/domain.md`, `docs/agents/implementation-references.md`, and `docs/agents/triage-labels.md` (the last only when `triage` is installed)
- For Local Markdown: the board name, unused port, main-checkout path, service name, review URL, package-script changes, and the project sources/tokens that will make the board visually identifiable

Let them edit before writing.

### 4. Write

**Pick the file to edit:**

- If `CLAUDE.md` exists, edit it.
- Else if `AGENTS.md` exists, edit it.
- If neither exists, ask the user which one to create; don't pick for them.

Never create `AGENTS.md` when `CLAUDE.md` already exists (or vice versa); always edit the one that's already there.

If an `## Agent skills` block already exists in the chosen file, update its contents in-place rather than appending a duplicate. Don't overwrite user edits to the surrounding sections.

The block:

```markdown
## Agent skills

### Issue tracker

[one-line summary of where issues are tracked]. See `docs/agents/issue-tracker.md`.

### Triage labels

[one-line summary of the label vocabulary]. See `docs/agents/triage-labels.md`.

### Domain docs

[one-line summary of layout: "single-context" or "multi-context"]. See `docs/agents/domain.md`.

### Implementation references

Specs and implementation tickets use the binding reference pass in `docs/agents/implementation-references.md`.
```

Include the `### Triage labels` sub-block, and write `docs/agents/triage-labels.md`, only when `triage` is installed and Section B ran. When it isn't, both are omitted.

Then write the docs files using the seed templates in this skill folder as a starting point:

- [issue-tracker-github.md](./issue-tracker-github.md): GitHub issue tracker
- [issue-tracker-gitlab.md](./issue-tracker-gitlab.md): GitLab issue tracker
- [issue-tracker-local.md](./issue-tracker-local.md): local-markdown issue tracker
- [triage-labels.md](./triage-labels.md): label mapping (only if `triage` is installed)
- [domain.md](./domain.md): domain doc consumer rules + layout
- [implementation-references.md](./implementation-references.md): binding implementation-reference policy

For Local Markdown, also copy the tested files from [`issue-board/`](./issue-board/) into `scripts/issue-board/`, preserving their tests. Apply [`ISSUE-BOARD-CONTRACT.md`](./ISSUE-BOARD-CONTRACT.md) completely: adapt the neutral scaffold to the repository's established product identity while preserving its parser, normalized detail sections, tab/expansion behavior, status mapping, API routes, three-second refresh, column names, and column order.

Add or merge these package scripts (create a minimal private `package.json` if the repo has none):

```json
{
  "issues:board": "node scripts/issue-board/server.mjs --host 0.0.0.0 --port <unused-port>",
  "issues:test": "node --test scripts/issue-board/*.test.mjs",
  "issues:reconcile": "node scripts/issue-board/reconcile.mjs",
  "issues:reconcile:apply": "node scripts/issue-board/reconcile.mjs --apply"
}
```

Run `npm run issues:test`, then complete the contract's verification gate against `/health`, `/api/board`, and `/`. On Linux with user-level systemd, install and enable a persistent `<repo-slug>-issue-board.service` rooted at the main checkout. On a remote host, bind `0.0.0.0` and report its Tailscale/MagicDNS URL; never give the human a loopback-only review link. If user-level systemd is unavailable, document the one-shot `npm run issues:board` command instead.

Document the contract's live progress protocol in both `AGENTS.md`/`CLAUDE.md` and `docs/agents/issue-tracker.md`: update each completed acceptance checkbox and append a dated comment before moving to the next criterion; non-trivial tickets must expose an intermediate checklist state. On start, finish, or block, update status/checklist/comments in the main checkout and run `issues:reconcile` followed by `issues:reconcile:apply`. Human-tandem tickets never auto-promote.

Do not perform project-specific library research during setup. Install the policy and pointers now; `to-spec`, `to-tickets`, `triage`, and direct `implement` runs call the model-invoked `implementation-reference-pass` when concrete work exists.

For "other" issue trackers, write `docs/agents/issue-tracker.md` from scratch using the user's description.

### 5. Done

Tell the user the setup is complete and which engineering skills will now read from these files. Mention that feature planning now includes the automatic implementation-reference gate. They can edit `docs/agents/*.md` directly later; re-running this skill is only necessary if they want to switch issue trackers or restart from scratch.

## Maintained fork

This customized skill is carried on the maintained fork `MayberryDT/mattpocock-skills`, branch `halla-customizations`, so normal skill updates retain the Local Markdown board default. Merge `mattpocock/skills/main` into that branch before updating the installed skill. Surface merge conflicts; never resolve them by dropping the local board policy or its tests.
