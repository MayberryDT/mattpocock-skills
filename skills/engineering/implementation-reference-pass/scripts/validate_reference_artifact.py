#!/usr/bin/env python3
"""Validate an implementation-reference artifact and optional ticket files."""

from __future__ import annotations

import argparse
import ipaddress
import re
import sys
from pathlib import Path
from urllib.parse import urlparse


REQUIRED_BASE_HEADINGS = (
    "Applicability",
    "Verdict",
    "Concern inventory",
    "Provenance",
)
REQUIRED_FULL_HEADINGS = (
    "Selected implementation references",
    "Behavior precedents",
    "Platform contracts",
    "Evaluated but not selected",
    "Ownership boundaries",
    "Ticket mapping",
)
TICKET_LABELS = (
    "Use directly",
    "Behavior reference",
    "Platform contract",
    "Prove explicitly",
)
REFERENCE_PROFILES = {
    "user-facing",
    "integration-or-mechanism",
    "internal-only",
}
PLACEHOLDER = re.compile(r"(?:<[^>]+>|\bTBD\b|\bTODO\b)", re.IGNORECASE)
URL = re.compile(r"https?://(?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,}(?:[^\s|)]*)?")
MARKDOWN_LINK = re.compile(r"\[[^]]+\]\(([^)\s]+)\)")
EXTERNAL_MARKDOWN_LINK = re.compile(r"\[[^]]+\]\((https?://[^)\s]+)\)")
SOURCE_REPOSITORY_HOSTS = {
    "github.com",
    "gitlab.com",
    "codeberg.org",
    "bitbucket.org",
    "git.sr.ht",
}
DEFERRED_PROOF = re.compile(
    r"\b(?:defer(?:red)?|later|skip|omit|waive|delay|postpone|pending|eventually|future)\b"
    r"|\b(?:until|after)\s+(?:launch|release|later)\b"
    r"|\bwithout\s+(?:verification|evidence|proof|tests?)\b",
    re.IGNORECASE,
)
COMPLETE_TICKET_HEADINGS = (
    "What to build",
    "Implementation outline",
    "Acceptance criteria",
    "Verification plan",
    "Scope boundaries",
    "Agent notes",
    "Blocked by",
    "Comments",
)


def section(text: str, heading: str) -> str | None:
    match = re.search(
        rf"^## {re.escape(heading)}\s*$\n(.*?)(?=^## |\Z)",
        text,
        re.MULTILINE | re.DOTALL,
    )
    return match.group(1).strip() if match else None


def table_rows(body: str) -> list[str]:
    lines = [line.strip() for line in body.splitlines() if line.strip().startswith("|")]
    separator_index = next(
        (index for index, line in enumerate(lines) if re.fullmatch(r"\|?[\s:|-]+\|?", line)),
        None,
    )
    return lines[separator_index + 1 :] if separator_index is not None else []


def table_cells(row: str) -> list[str]:
    return [cell.strip() for cell in row.strip().strip("|").split("|")]


def unexplained_none(value: str) -> bool:
    match = re.match(r"^(?:none|n/a|not required)\b(.*)$", value, re.IGNORECASE)
    if not match:
        return False
    remainder = match.group(1).strip(" .,:;()-")
    return len(remainder.split()) < 3


def justified_absence(value: str) -> bool:
    match = re.match(r"^(?:none|n/a|not required|not applicable)\b(.*)$", value, re.IGNORECASE)
    if not match:
        return False
    remainder = match.group(1).strip(" .,:;()-")
    return len(remainder.split()) >= 3


def markdown_urls(value: str) -> list[str]:
    return EXTERNAL_MARKDOWN_LINK.findall(value)


def public_url(value: str) -> bool:
    parsed = urlparse(value)
    hostname = (parsed.hostname or "").lower().rstrip(".")
    if parsed.scheme not in {"http", "https"} or not hostname:
        return False
    if hostname == "localhost" or hostname.endswith((".localhost", ".local", ".internal", ".ts.net")):
        return False
    try:
        return ipaddress.ip_address(hostname).is_global
    except ValueError:
        return "." in hostname


def public_markdown_urls(value: str) -> list[str]:
    return [url for url in markdown_urls(value) if public_url(url)]


def source_repository_url(value: str) -> bool:
    parsed = urlparse(value)
    hostname = (parsed.hostname or "").lower().rstrip(".")
    parts = [part for part in parsed.path.split("/") if part]
    if hostname not in SOURCE_REPOSITORY_HOSTS or len(parts) < 2:
        return False
    if hostname == "github.com" and parts[0].lower() in {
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
    }:
        return False
    return public_url(value)


def normalized_urls(value: str) -> set[str]:
    return {url.rstrip("/").lower() for url in public_markdown_urls(value)}


def source_identity(value: str) -> str:
    parsed = urlparse(value)
    hostname = (parsed.hostname or "").lower().rstrip(".")
    parts = [part for part in parsed.path.split("/") if part]
    if hostname in SOURCE_REPOSITORY_HOSTS and len(parts) >= 2:
        return f"{hostname}/{'/'.join(parts[:2]).lower()}"
    path = parsed.path.rstrip("/").lower() or "/"
    return f"{hostname}{path}"


def source_identities(value: str) -> set[str]:
    return {source_identity(url) for url in public_markdown_urls(value)}


def carries_source(mapped_url: str, ticket_value: str) -> bool:
    mapped = urlparse(mapped_url)
    mapped_path = mapped.path.rstrip("/")
    for candidate_url in public_markdown_urls(ticket_value):
        candidate = urlparse(candidate_url)
        candidate_path = candidate.path.rstrip("/")
        if (
            candidate.scheme.lower() == mapped.scheme.lower()
            and (candidate.hostname or "").lower() == (mapped.hostname or "").lower()
            and (candidate_path == mapped_path or candidate_path.startswith(f"{mapped_path}/"))
        ):
            return True
    return False


def validate_reference_values(
    context: str,
    profile: str,
    direct: str,
    behavior: str,
    platform: str,
) -> list[str]:
    errors: list[str] = []
    values = {
        "Use directly": direct,
        "Behavior reference": behavior,
        "Platform contract": platform,
    }

    for label, value in values.items():
        if justified_absence(value):
            continue
        if not public_markdown_urls(value):
            errors.append(
                f"{context}: '{label}' needs a direct public Markdown source link or justified absence"
            )

    if profile in {"user-facing", "integration-or-mechanism"}:
        if justified_absence(behavior):
            errors.append(
                f"{context}: a {profile} 'Behavior reference' may not be Not applicable"
            )
        elif not any(source_repository_url(url) for url in markdown_urls(behavior)):
            errors.append(
                f"{context}: a {profile} 'Behavior reference' needs a public source repository link"
            )

    if source_identities(behavior) & source_identities(platform):
        errors.append(
            f"{context}: 'Behavior reference' and 'Platform contract' must use different sources"
        )

    if not justified_absence(direct):
        if not re.search(r"\b(?:v?\d+(?:\.\d+)*|version|major|minor|compatib|current stable|stable)\b", direct, re.IGNORECASE):
            errors.append(f"{context}: 'Use directly' must state a version or compatibility boundary")
        if not re.search(r"\b(?:owns?|ownership|boundary|responsib)\w*\b", direct, re.IGNORECASE):
            errors.append(f"{context}: 'Use directly' must state an ownership boundary")

    if not justified_absence(behavior) and not re.search(
        r"\b(?:do not|don't|must not|never)\s+copy\b", behavior, re.IGNORECASE
    ):
        errors.append(f"{context}: 'Behavior reference' must state an explicit do-not-copy boundary")

    return errors


def artifact_status(text: str) -> str:
    applicability = section(text, "Applicability") or ""
    match = re.search(r"^- \*\*Status:\*\*\s*(.+)$", applicability, re.MULTILINE)
    return match.group(1).strip().lower() if match else ""


def ticket_mapping_rows(text: str) -> dict[str, list[str]]:
    mapping = section(text, "Ticket mapping") or ""
    rows: dict[str, list[str]] = {}
    for row in table_rows(mapping):
        cells = table_cells(row)
        if len(cells) >= 6:
            rows[cells[0].strip().casefold()] = cells
    return rows


def hollow(value: str) -> bool:
    if PLACEHOLDER.search(value):
        return True
    compact = re.sub(r"[\s|*`#_\[\]():;,./\\-]+", "", value)
    return len(compact) < 3


def concrete(value: str) -> bool:
    words = re.findall(r"[A-Za-z0-9]+", value)
    return not hollow(value) and len(words) >= 3 and len("".join(words)) >= 12


def artifact_target(value: str) -> str:
    markdown_link = re.search(r"\[[^]]+\]\(([^)]+)\)", value)
    return markdown_link.group(1) if markdown_link else value.strip().strip("`")


def artifact_name(value: str) -> str:
    return Path(urlparse(artifact_target(value)).path).name


def resolves_to_artifact(value: str, ticket: Path, expected_artifact: Path) -> bool:
    target = artifact_target(value)
    parsed = urlparse(target)
    if parsed.scheme in {"http", "https"}:
        return artifact_name(value) == expected_artifact.name

    candidate = Path(target)
    expected = expected_artifact.resolve()
    if candidate.is_absolute():
        return candidate.resolve() == expected

    bases = [Path.cwd(), ticket.parent, *ticket.parents]
    return any((base / candidate).resolve() == expected for base in bases)


def validate_artifact(path: Path) -> list[str]:
    errors: list[str] = []
    text = path.read_text(encoding="utf-8")

    for heading in REQUIRED_BASE_HEADINGS:
        body = section(text, heading)
        if body is None:
            errors.append(f"{path}: missing '## {heading}'")
        elif not body or not concrete(body):
            errors.append(f"{path}: empty '## {heading}'")
        elif PLACEHOLDER.search(body):
            errors.append(f"{path}: unresolved placeholder in '## {heading}'")

    applicability = section(text, "Applicability") or ""
    status_match = re.search(r"^- \*\*Status:\*\*\s*(.+)$", applicability, re.MULTILINE)
    reason_match = re.search(r"^- \*\*Reason:\*\*\s*(.+)$", applicability, re.MULTILINE)
    status = status_match.group(1).strip().lower() if status_match else ""
    reason = reason_match.group(1).strip() if reason_match else ""

    if status not in {"required", "not required"}:
        errors.append(f"{path}: Applicability Status must be 'Required' or 'Not required'")
    if not reason or PLACEHOLDER.search(reason) or not concrete(reason):
        errors.append(f"{path}: Applicability Reason must be concrete")

    provenance = section(text, "Provenance") or ""
    for label in ("Research date", "Inputs read"):
        match = re.search(rf"^- \*\*{re.escape(label)}:\*\*\s*(.+)$", provenance, re.MULTILINE)
        if not match or hollow(match.group(1)):
            errors.append(f"{path}: Provenance needs a concrete '{label}' value")

    if status == "required":
        for heading in REQUIRED_FULL_HEADINGS:
            body = section(text, heading)
            if body is None:
                errors.append(f"{path}: missing '## {heading}'")
            elif not body or hollow(body):
                errors.append(f"{path}: empty '## {heading}'")
            elif PLACEHOLDER.search(body):
                errors.append(f"{path}: unresolved placeholder in '## {heading}'")

        for heading, expected_cells in (("Concern inventory", 3), ("Ticket mapping", 6)):
            body = section(text, heading) or ""
            rows = table_rows(body)
            if not rows:
                errors.append(f"{path}: '## {heading}' needs at least one populated table row")
            for row_number, row in enumerate(rows, start=1):
                cells = table_cells(row)
                if len(cells) < expected_cells or any(hollow(cell) for cell in cells[:expected_cells]):
                    errors.append(f"{path}: row {row_number} in '## {heading}' has an empty required cell")

        for heading, expected_cells in (
            ("Selected implementation references", 5),
            ("Behavior precedents", 4),
            ("Platform contracts", 4),
        ):
            body = section(text, heading) or ""
            rows = table_rows(body)
            if not rows:
                errors.append(f"{path}: '## {heading}' needs at least one populated table row")
            for row_number, row in enumerate(rows, start=1):
                cells = table_cells(row)
                if len(cells) < expected_cells or any(hollow(cell) for cell in cells[:expected_cells]):
                    errors.append(f"{path}: row {row_number} in '## {heading}' has an empty required cell")
                source_cell = cells[expected_cells - 1] if len(cells) >= expected_cells else ""
                valid_source = (
                    any(source_repository_url(url) for url in markdown_urls(source_cell))
                    if heading == "Behavior precedents"
                    else bool(public_markdown_urls(source_cell))
                )
                if not valid_source:
                    errors.append(
                        f"{path}: row {row_number} in '## {heading}' needs a named public primary-source Markdown link in its source cell"
                    )

        mapping = section(text, "Ticket mapping") or ""
        mapping_keys: set[str] = set()
        research_sections = {
            "Use directly": source_identities(section(text, "Selected implementation references") or ""),
            "Behavior reference": source_identities(section(text, "Behavior precedents") or ""),
            "Platform contract": source_identities(section(text, "Platform contracts") or ""),
        }
        for row_number, row in enumerate(table_rows(mapping), start=1):
            cells = table_cells(row)
            if len(cells) < 6:
                continue
            mapping_key = cells[0].strip().casefold()
            if mapping_key in mapping_keys:
                errors.append(
                    f"{path}: row {row_number} in '## Ticket mapping' has a duplicate Ticket mapping key '{cells[0]}'"
                )
            mapping_keys.add(mapping_key)
            profile = cells[1].lower()
            context = f"{path}: row {row_number} in '## Ticket mapping'"
            if profile not in REFERENCE_PROFILES:
                errors.append(
                    f"{context}: Reference profile must be one of {', '.join(sorted(REFERENCE_PROFILES))}"
                )
                continue
            if profile == "internal-only":
                errors.append(f"{context}: a Required artifact may not use internal-only")
            errors.extend(
                validate_reference_values(context, profile, cells[2], cells[3], cells[4])
            )
            for label, value in zip(TICKET_LABELS[:3], cells[2:5]):
                if justified_absence(value):
                    continue
                if not source_identities(value).issubset(research_sections[label]):
                    heading = {
                        "Use directly": "Selected implementation references",
                        "Behavior reference": "Behavior precedents",
                        "Platform contract": "Platform contracts",
                    }[label]
                    errors.append(
                        f"{context}: '{label}' source is not bound to '## {heading}'"
                    )
            proof = cells[5]
            if not concrete(proof) or DEFERRED_PROOF.search(proof) or re.match(
                r"^(?:none|n/a|not required)\b", proof, re.IGNORECASE
            ):
                errors.append(f"{context}: 'Prove explicitly' must be concrete and non-deferred")

        selected = section(text, "Selected implementation references") or ""
        selected_header = next(
            (line for line in selected.splitlines() if line.strip().startswith("|")),
            "",
        )
        if "version" not in selected_header.lower() and "compatib" not in selected_header.lower():
            errors.append(
                f"{path}: '## Selected implementation references' needs a version or compatibility column"
            )

        for label in ("Freshness checked", "License notes", "Source verification"):
            match = re.search(rf"^- \*\*{re.escape(label)}:\*\*\s*(.+)$", provenance, re.MULTILINE)
            if not match or hollow(match.group(1)):
                errors.append(f"{path}: Provenance needs a concrete '{label}' value")

    return errors


def validate_ticket(
    path: Path,
    expected_artifact: Path | None = None,
    expected_reference: str | None = None,
    require_complete: bool = False,
) -> list[str]:
    errors: list[str] = []
    text = path.read_text(encoding="utf-8")
    body = section(text, "Required implementation references")
    if body is None:
        return [f"{path}: missing '## Required implementation references'"]

    artifact_match = re.search(r"^- \*\*Reference artifact:\*\*\s*(.+)$", body, re.MULTILINE)
    if not artifact_match:
        errors.append(f"{path}: missing reference field 'Reference artifact'")
    else:
        artifact_value = artifact_match.group(1).strip()
        if PLACEHOLDER.search(artifact_value) or not (".md" in artifact_value or URL.search(artifact_value)):
            errors.append(f"{path}: 'Reference artifact' must name a Markdown path or URL")
        elif not MARKDOWN_LINK.search(artifact_value):
            errors.append(f"{path}: 'Reference artifact' must be a clickable Markdown link")
        elif expected_artifact:
            if artifact_name(artifact_value) != expected_artifact.name:
                errors.append(
                    f"{path}: 'Reference artifact' does not match validated artifact {expected_artifact.name}"
                )
            elif urlparse(artifact_target(artifact_value)).scheme in {"http", "https"}:
                if not expected_reference or artifact_target(artifact_value) != expected_reference:
                    errors.append(
                        f"{path}: remote 'Reference artifact' needs the exact expected reference"
                    )
            elif not resolves_to_artifact(artifact_value, path, expected_artifact):
                errors.append(
                    f"{path}: 'Reference artifact' does not resolve to validated artifact {expected_artifact}"
                )

    profile_match = re.search(r"^- \*\*Reference profile:\*\*\s*(.+)$", body, re.MULTILINE)
    profile = profile_match.group(1).strip().lower() if profile_match else ""
    if profile not in REFERENCE_PROFILES:
        errors.append(
            f"{path}: 'Reference profile' must be one of {', '.join(sorted(REFERENCE_PROFILES))}"
        )

    mapping_key_match = re.search(r"^- \*\*Reference mapping key:\*\*\s*(.+)$", body, re.MULTILINE)
    mapping_key = mapping_key_match.group(1).strip() if mapping_key_match else ""
    if not mapping_key or hollow(mapping_key):
        errors.append(f"{path}: missing or hollow 'Reference mapping key'")
    elif unexplained_none(mapping_key):
        errors.append(f"{path}: 'Reference mapping key' may be Not applicable only with a reason")

    field_values: dict[str, str] = {}
    for label in TICKET_LABELS:
        match = re.search(rf"^- \*\*{re.escape(label)}:\*\*\s*(.+)$", body, re.MULTILINE)
        if not match:
            errors.append(f"{path}: missing reference field '{label}'")
            continue
        value = match.group(1).strip()
        field_values[label] = value
        if hollow(value):
            errors.append(f"{path}: hollow or unresolved value in '{label}'")
        if label == "Prove explicitly" and re.match(
            r"^(?:none|n/a|not required)\b", value, re.IGNORECASE
        ):
            errors.append(f"{path}: 'Prove explicitly' may not be None")
        elif label == "Prove explicitly" and DEFERRED_PROOF.search(value):
            errors.append(f"{path}: 'Prove explicitly' may not defer evidence")
        elif unexplained_none(value):
            errors.append(f"{path}: '{label}' may be None only with a reason")
    if profile in REFERENCE_PROFILES and all(label in field_values for label in TICKET_LABELS[:3]):
        errors.extend(
            validate_reference_values(
                str(path),
                profile,
                field_values["Use directly"],
                field_values["Behavior reference"],
                field_values["Platform contract"],
            )
        )

    if expected_artifact and expected_artifact.exists() and mapping_key:
        artifact_text = expected_artifact.read_text(encoding="utf-8")
        status = artifact_status(artifact_text)
        if justified_absence(mapping_key):
            if status != "not required":
                errors.append(
                    f"{path}: 'Reference mapping key' may be Not applicable only when the artifact Status is Not required"
                )
        elif status == "not required":
            errors.append(
                f"{path}: 'Reference mapping key' must be Not applicable when the artifact Status is Not required"
            )
        elif status == "required":
            mapping = ticket_mapping_rows(artifact_text)
            mapped = mapping.get(mapping_key.casefold())
            if not mapped:
                errors.append(
                    f"{path}: Reference mapping key '{mapping_key}' does not exist in the artifact Ticket mapping"
                )
            elif len(mapped) >= 6:
                mapped_profile = mapped[1].strip().lower()
                if profile != mapped_profile:
                    errors.append(
                        f"{path}: Reference profile '{profile}' does not match Ticket mapping profile '{mapped_profile}'"
                    )
                if profile == "internal-only":
                    errors.append(f"{path}: a Required artifact may not use internal-only")
                for label, mapped_value in zip(TICKET_LABELS[:3], mapped[2:5]):
                    ticket_value = field_values.get(label, "")
                    if justified_absence(mapped_value):
                        if not justified_absence(ticket_value):
                            errors.append(
                                f"{path}: '{label}' does not preserve the mapped justified absence"
                            )
                        continue
                    mapped_sources = source_identities(mapped_value)
                    ticket_sources = source_identities(ticket_value)
                    if mapped_sources != ticket_sources:
                        if mapped_sources - ticket_sources:
                            detail = f"does not carry mapped source {sorted(mapped_sources - ticket_sources)[0]}"
                        else:
                            detail = "does not exactly match mapped sources"
                        errors.append(
                            f"{path}: '{label}' {detail}"
                        )
                mapped_proof = mapped[5].strip()
                ticket_proof = field_values.get("Prove explicitly", "")
                if mapped_proof.casefold() not in ticket_proof.casefold():
                    errors.append(f"{path}: 'Prove explicitly' does not carry mapped proof")

    if require_complete:
        for heading in COMPLETE_TICKET_HEADINGS:
            ticket_body = section(text, heading)
            if ticket_body is None:
                errors.append(f"{path}: missing ticket section '## {heading}'")
            elif not concrete(ticket_body):
                errors.append(f"{path}: ticket section '## {heading}' must be concrete")
        criteria = section(text, "Acceptance criteria") or ""
        if not re.search(r"^- \[[ xX]\]\s+\S", criteria, re.MULTILINE):
            errors.append(f"{path}: Acceptance criteria needs at least one checkbox")

    return errors


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("artifact", type=Path)
    parser.add_argument("--tickets", type=Path, help="Directory containing Markdown ticket files")
    parser.add_argument("--artifact-reference", help="Exact URL used by remote ticket bodies")
    parser.add_argument("--require-complete-ticket", action="store_true")
    args = parser.parse_args()

    errors = validate_artifact(args.artifact)
    if args.tickets:
        ticket_paths = sorted(args.tickets.glob("*.md"))
        if not ticket_paths:
            errors.append(f"{args.tickets}: no Markdown tickets found")
        for ticket_path in ticket_paths:
            errors.extend(
                validate_ticket(
                    ticket_path,
                    expected_artifact=args.artifact,
                    expected_reference=args.artifact_reference,
                    require_complete=args.require_complete_ticket,
                )
            )

    if errors:
        print("\n".join(f"ERROR: {error}" for error in errors), file=sys.stderr)
        return 1

    print(f"OK: {args.artifact}")
    if args.tickets:
        print(f"OK: {len(ticket_paths)} ticket(s) in {args.tickets}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
