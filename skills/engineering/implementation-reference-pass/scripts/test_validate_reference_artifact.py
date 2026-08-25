from __future__ import annotations

import tempfile
import unittest
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from validate_reference_artifact import validate_artifact, validate_ticket


FULL_ARTIFACT = """# Example implementation references

## Applicability

- **Status:** Required
- **Reason:** The feature changes keyboard, persistence, and browser permission behavior.

## Verdict

Use the selected primitives and keep durable state in the application.

## Concern inventory

| Concern and surface | Failure if invented | Reference needed |
| --- | --- | --- |
| Composer | Wrong Enter behavior | Chat precedent |

## Selected implementation references

| Concern | Use directly | Version or compatibility range | Ownership boundary | Primary sources |
| --- | --- | --- | --- | --- |
| Focus | [Library](https://example.com/library) | Current stable major | App owns state | [Library docs](https://example.com/docs) |

## Behavior precedents

| Surface | Project and exact behavior | Do not copy | Primary sources |
| --- | --- | --- | --- |
| Chat | [Mattermost](https://github.com/mattermost/mattermost) Enter behavior | Visuals | [Mattermost source](https://github.com/mattermost/mattermost) |

## Platform contracts

| Surface | Contract | Required behavior | Primary sources |
| --- | --- | --- | --- |
| Composer | [HTML form](https://html.spec.whatwg.org/multipage/forms.html) | Native submit | [HTML Standard](https://html.spec.whatwg.org/) |

## Evaluated but not selected

| Candidate | Why it was credible | Why it was not selected |
| --- | --- | --- |
| Alternative | Maintained | Duplicates selected primitive |

## Ownership boundaries

The application owns durable truth and error recovery.

## Ticket mapping

| Ticket or surface | Reference profile | Use directly | Behavior reference | Platform contract | Prove explicitly |
| --- | --- | --- | --- | --- | --- |
| Composer | user-facing | [Library stable major](https://example.com/library); the application owns message truth | [Mattermost](https://github.com/mattermost/mattermost) sends on Enter; do not copy visuals | [HTML form](https://html.spec.whatwg.org/multipage/forms.html) owns submission | Browser tests for Enter and Shift+Enter. |

## Provenance

- **Research date:** 2026-08-19
- **Inputs read:** spec and manifest
- **Freshness checked:** current release
- **License notes:** behavior observation only
- **Source verification:** opened every repository and exact behavior source on 2026-08-19
"""

GOOD_TICKET = """# Ticket

## Required implementation references

- **Reference artifact:** [Example implementation references](.research/example-implementation-references.md)
- **Reference mapping key:** Composer
- **Reference profile:** user-facing
- **Use directly:** [Library component](https://example.com/library) at the selected stable major; the application owns message state.
- **Behavior reference:** [Mattermost composer](https://github.com/mattermost/mattermost) sends on Enter and inserts a newline on Shift+Enter; do not copy its styling.
- **Platform contract:** [Native HTML form submission](https://html.spec.whatwg.org/multipage/forms.html#forms) owns keyboard submission semantics.
- **Prove explicitly:** Browser tests for Enter and Shift+Enter.

## Acceptance criteria
"""

DIRECT_REFERENCE = "[Library component](https://example.com/library) at the selected stable major; the application owns message state."
BEHAVIOR_REFERENCE = "[Mattermost composer](https://github.com/mattermost/mattermost) sends on Enter and inserts a newline on Shift+Enter; do not copy its styling."
PLATFORM_REFERENCE = "[Native HTML form submission](https://html.spec.whatwg.org/multipage/forms.html#forms) owns keyboard submission semantics."


class ArtifactValidationTests(unittest.TestCase):
    def write(self, content: str) -> Path:
        directory = Path(tempfile.mkdtemp())
        path = directory / "artifact.md"
        path.write_text(content, encoding="utf-8")
        return path

    def test_accepts_complete_artifact(self) -> None:
        self.assertEqual(validate_artifact(self.write(FULL_ARTIFACT)), [])

    def test_accepts_not_required_with_reason(self) -> None:
        content = """# Internal refactor references

## Applicability

- **Status:** Not required
- **Reason:** This private rename preserves all external and user-visible behavior.

## Verdict

No external mechanism changes.

## Concern inventory

Only private symbol names change.

## Provenance

- **Research date:** 2026-08-19
- **Inputs read:** internal refactor request and current module boundary
"""
        self.assertEqual(validate_artifact(self.write(content)), [])

    def test_rejects_unexplained_none_in_ticket(self) -> None:
        ticket = self.write(GOOD_TICKET.replace(DIRECT_REFERENCE, "None"))
        self.assertTrue(any("only with a reason" in error for error in validate_ticket(ticket)))

    def test_rejects_punctuated_or_hollow_none_in_ticket(self) -> None:
        for value in ("None -", "None \u2014", "None because"):
            with self.subTest(value=value):
                ticket = self.write(GOOD_TICKET.replace(DIRECT_REFERENCE, value))
                self.assertTrue(any("only with a reason" in error for error in validate_ticket(ticket)))

    def test_rejects_unexplained_not_required_in_ticket(self) -> None:
        ticket = self.write(GOOD_TICKET.replace(DIRECT_REFERENCE, "Not required"))
        self.assertTrue(any("only with a reason" in error for error in validate_ticket(ticket)))

    def test_rejects_none_for_proof(self) -> None:
        for value in (
            "None because proof was deferred",
            "Not required because the change is internal",
        ):
            with self.subTest(value=value):
                ticket = self.write(
                    GOOD_TICKET.replace("Browser tests for Enter and Shift+Enter.", value)
                )
                self.assertTrue(any("may not be None" in error for error in validate_ticket(ticket)))

    def test_rejects_deferred_proof(self) -> None:
        for value in (
            "Proof deferred until after release.",
            "Skip all verification until launch.",
        ):
            with self.subTest(value=value):
                ticket = self.write(
                    GOOD_TICKET.replace("Browser tests for Enter and Shift+Enter.", value)
                )
                self.assertTrue(any("may not defer evidence" in error for error in validate_ticket(ticket)))

    def test_rejects_hollow_not_required_artifact(self) -> None:
        content = """# Internal refactor references

## Applicability

- **Status:** Not required
- **Reason:** This private rename preserves all external and user-visible behavior.

## Verdict

## Concern inventory

## Provenance
"""
        errors = validate_artifact(self.write(content))
        self.assertTrue(any("empty '## Verdict'" in error for error in errors))

    def test_rejects_token_not_required_rationale(self) -> None:
        content = """# Internal refactor references

## Applicability

- **Status:** Not required
- **Reason:** x

## Verdict

abc

## Concern inventory

abc

## Provenance

abc
"""
        self.assertTrue(validate_artifact(self.write(content)))

    def test_rejects_unsourced_reference_row(self) -> None:
        artifact = self.write(
            FULL_ARTIFACT.replace(
                "[Mattermost source](https://github.com/mattermost/mattermost)",
                "No source recorded",
            )
        )
        self.assertTrue(
            any("Behavior precedents' needs a named public primary-source Markdown link" in error for error in validate_artifact(artifact))
        )

    def test_rejects_ticket_mapping_without_source_links(self) -> None:
        artifact = self.write(
            FULL_ARTIFACT.replace(
                "| Composer | user-facing | [Library stable major](https://example.com/library); the application owns message truth | [Mattermost](https://github.com/mattermost/mattermost) sends on Enter; do not copy visuals | [HTML form](https://html.spec.whatwg.org/multipage/forms.html) owns submission | Browser tests for Enter and Shift+Enter. |",
                "| Composer | user-facing | Library | Mattermost Enter-to-send | HTML form | Keyboard test |",
            )
        )
        errors = validate_artifact(artifact)
        self.assertTrue(any("Ticket mapping" in error and "source link" in error for error in errors))

    def test_rejects_empty_ticket_mapping(self) -> None:
        artifact = self.write(
            FULL_ARTIFACT.replace(
                "| Composer | user-facing | [Library stable major](https://example.com/library); the application owns message truth | [Mattermost](https://github.com/mattermost/mattermost) sends on Enter; do not copy visuals | [HTML form](https://html.spec.whatwg.org/multipage/forms.html) owns submission | Browser tests for Enter and Shift+Enter. |",
                "",
            )
        )
        self.assertTrue(any("Ticket mapping' needs at least one" in error for error in validate_artifact(artifact)))

    def test_rejects_missing_provenance_value(self) -> None:
        artifact = self.write(FULL_ARTIFACT.replace("- **License notes:** behavior observation only", ""))
        self.assertTrue(any("License notes" in error for error in validate_artifact(artifact)))

    def test_rejects_selected_references_without_version_column(self) -> None:
        artifact = self.write(
            FULL_ARTIFACT.replace(
                "| Concern | Use directly | Version or compatibility range | Ownership boundary | Primary sources |",
                "| Concern | Use directly | Ownership boundary | Primary sources |",
            )
        )
        self.assertTrue(any("version or compatibility column" in error for error in validate_artifact(artifact)))

    def test_rejects_ticket_without_artifact_link(self) -> None:
        ticket = self.write(
            GOOD_TICKET.replace(
                "- **Reference artifact:** [Example implementation references](.research/example-implementation-references.md)\n",
                "",
            )
        )
        self.assertTrue(any("Reference artifact" in error for error in validate_ticket(ticket)))

    def test_rejects_plain_text_artifact_path(self) -> None:
        ticket = self.write(
            GOOD_TICKET.replace(
                "[Example implementation references](.research/example-implementation-references.md)",
                "`.research/example-implementation-references.md`",
            )
        )
        self.assertTrue(any("clickable Markdown link" in error for error in validate_ticket(ticket)))

    def test_rejects_unlinked_actionable_reference_fields(self) -> None:
        replacements = {
            "Use directly": (
                DIRECT_REFERENCE,
                "Library component at the selected stable major; the application owns message state.",
            ),
            "Behavior reference": (
                BEHAVIOR_REFERENCE,
                "Project composer sends on Enter and inserts a newline on Shift+Enter; do not copy its styling.",
            ),
            "Platform contract": (
                PLATFORM_REFERENCE,
                "Native HTML form submission owns keyboard submission semantics.",
            ),
        }
        for label, (linked, unlinked) in replacements.items():
            with self.subTest(label=label):
                ticket = self.write(GOOD_TICKET.replace(linked, unlinked))
                errors = validate_ticket(ticket)
                self.assertTrue(any(label in error and "source link" in error for error in errors))

    def test_accepts_justified_absence_without_source_link(self) -> None:
        ticket = self.write(
            GOOD_TICKET.replace("user-facing", "internal-only").replace(
                BEHAVIOR_REFERENCE,
                "Not applicable because this internal ticket changes no user-visible or externally observable behavior.",
            )
        )
        self.assertEqual(validate_ticket(ticket), [])

    def test_rejects_missing_or_unknown_reference_profile(self) -> None:
        missing = self.write(GOOD_TICKET.replace("- **Reference profile:** user-facing\n", ""))
        self.assertTrue(any("Reference profile" in error for error in validate_ticket(missing)))

        unknown = self.write(GOOD_TICKET.replace("user-facing", "frontend-ish"))
        self.assertTrue(any("Reference profile" in error for error in validate_ticket(unknown)))

    def test_rejects_missing_reference_mapping_key(self) -> None:
        ticket = self.write(GOOD_TICKET.replace("- **Reference mapping key:** Composer\n", ""))
        self.assertTrue(any("Reference mapping key" in error for error in validate_ticket(ticket)))

    def test_rejects_duplicate_ticket_mapping_key(self) -> None:
        duplicate = self.write(
            FULL_ARTIFACT.replace(
                "## Provenance",
                "| Composer | internal-only | Not applicable because no dependency changes | Not applicable because no observable behavior changes | Not applicable because no platform contract changes | Unit test |\n\n## Provenance",
            )
        )
        self.assertTrue(any("duplicate Ticket mapping key" in error for error in validate_artifact(duplicate)))

    def test_rejects_ticket_that_diverges_from_artifact_mapping(self) -> None:
        root = Path(tempfile.mkdtemp())
        artifact = root / ".research" / "example-implementation-references.md"
        artifact.parent.mkdir()
        artifact.write_text(FULL_ARTIFACT, encoding="utf-8")
        ticket = root / ".scratch" / "example" / "issues" / "01-example.md"
        ticket.parent.mkdir(parents=True)

        cases = {
            "unknown key": (
                GOOD_TICKET.replace("**Reference mapping key:** Composer", "**Reference mapping key:** Unknown"),
                "does not exist",
            ),
            "profile mismatch": (
                GOOD_TICKET.replace("**Reference profile:** user-facing", "**Reference profile:** internal-only"),
                "does not match Ticket mapping profile",
            ),
            "source mismatch": (
                GOOD_TICKET.replace(
                    "https://github.com/mattermost/mattermost",
                    "https://github.com/zulip/zulip",
                ),
                "does not carry mapped source",
            ),
            "contradictory extra behavior source": (
                GOOD_TICKET.replace(
                    BEHAVIOR_REFERENCE,
                    BEHAVIOR_REFERENCE + " [Zulip](https://github.com/zulip/zulip) is selected instead; do not copy its styling.",
                ),
                "does not exactly match mapped sources",
            ),
            "proof mismatch": (
                GOOD_TICKET.replace(
                    "Browser tests for Enter and Shift+Enter.",
                    "Only run an unrelated unit test.",
                ),
                "does not carry mapped proof",
            ),
        }
        for name, (content, expected) in cases.items():
            with self.subTest(name=name):
                ticket.write_text(content, encoding="utf-8")
                self.assertTrue(
                    any(expected in error for error in validate_ticket(ticket, expected_artifact=artifact))
                )

    def test_rejects_internal_behavior_source_for_user_facing_ticket(self) -> None:
        ticket = self.write(
            GOOD_TICKET.replace(
                "https://github.com/mattermost/mattermost",
                "http://100.105.117.93:3131/sessions/example",
            )
        )
        self.assertTrue(any("public source repository" in error for error in validate_ticket(ticket)))

    def test_rejects_platform_standard_as_user_facing_behavior_source(self) -> None:
        ticket = self.write(
            GOOD_TICKET.replace(
                BEHAVIOR_REFERENCE,
                "[WCAG status messages](https://www.w3.org/WAI/WCAG21/Understanding/status-messages.html) defines announcements; do not copy its prose.",
            )
        )
        self.assertTrue(any("public source repository" in error for error in validate_ticket(ticket)))

    def test_rejects_same_source_for_behavior_and_platform(self) -> None:
        ticket = self.write(
            GOOD_TICKET.replace(
                PLATFORM_REFERENCE,
                "[Mattermost composer](https://github.com/mattermost/mattermost) owns keyboard semantics.",
            )
        )
        self.assertTrue(any("must use different sources" in error for error in validate_ticket(ticket)))

    def test_rejects_same_repository_with_different_paths_for_behavior_and_platform(self) -> None:
        ticket = self.write(
            GOOD_TICKET.replace(
                PLATFORM_REFERENCE,
                "[Mattermost keyboard docs](https://github.com/mattermost/mattermost/tree/master/docs) own keyboard semantics.",
            )
        )
        self.assertTrue(any("must use different sources" in error for error in validate_ticket(ticket)))

    def test_rejects_absent_behavior_for_user_facing_ticket(self) -> None:
        ticket = self.write(
            GOOD_TICKET.replace(
                BEHAVIOR_REFERENCE,
                "Not applicable because behavior was completely specified by the internal design document.",
            )
        )
        self.assertTrue(any("user-facing" in error and "Behavior reference" in error for error in validate_ticket(ticket)))

    def test_rejects_semantically_invalid_ticket_mapping_rows(self) -> None:
        internal = self.write(
            FULL_ARTIFACT.replace(
                "[Mattermost](https://github.com/mattermost/mattermost) sends on Enter; do not copy visuals",
                "[GBrain](http://100.105.117.93:3131/sessions/example) sends on Enter; do not copy visuals",
            )
        )
        self.assertTrue(any("public source repository" in error for error in validate_artifact(internal)))

        absent = self.write(
            FULL_ARTIFACT.replace(
                "[Mattermost](https://github.com/mattermost/mattermost) sends on Enter; do not copy visuals",
                "Not applicable because an internal document fully specifies this user-facing behavior",
            )
        )
        self.assertTrue(any("user-facing" in error and "Behavior reference" in error for error in validate_artifact(absent)))

        duplicated = self.write(
            FULL_ARTIFACT.replace(
                "[HTML form](https://html.spec.whatwg.org/multipage/forms.html)",
                "[Mattermost](https://github.com/mattermost/mattermost)",
            )
        )
        self.assertTrue(any("must use different sources" in error for error in validate_artifact(duplicated)))

    def test_rejects_mapping_sources_not_bound_to_research_tables(self) -> None:
        artifact = self.write(
            FULL_ARTIFACT.replace(
                "[Mattermost](https://github.com/mattermost/mattermost) sends on Enter; do not copy visuals",
                "[Zulip](https://github.com/zulip/zulip) sends on Enter; do not copy visuals",
            )
        )
        self.assertTrue(any("not bound to '## Behavior precedents'" in error for error in validate_artifact(artifact)))

    def test_rejects_required_mapping_with_internal_profile_or_absent_behavior(self) -> None:
        artifact = self.write(
            FULL_ARTIFACT.replace("| Composer | user-facing |", "| Composer | internal-only |").replace(
                "[Mattermost](https://github.com/mattermost/mattermost) sends on Enter; do not copy visuals",
                "Not applicable because this ticket was incorrectly classified as internal work",
            )
        )
        self.assertTrue(any("Required artifact may not use internal-only" in error for error in validate_artifact(artifact)))

    def test_rejects_not_required_artifact_ticket_with_arbitrary_mapping_key(self) -> None:
        artifact_content = """# Internal references

## Applicability

- **Status:** Not required
- **Reason:** This private rename preserves every observable contract.

## Verdict

No external behavior changes.

## Concern inventory

Only private symbol names change.

## Provenance

- **Research date:** 2026-08-19
- **Inputs read:** current private module
"""
        root = Path(tempfile.mkdtemp())
        artifact = root / ".research" / "example-implementation-references.md"
        artifact.parent.mkdir()
        artifact.write_text(artifact_content, encoding="utf-8")
        ticket = root / "ticket.md"
        ticket.write_text(
            GOOD_TICKET.replace("user-facing", "internal-only")
            .replace("**Reference mapping key:** Composer", "**Reference mapping key:** Arbitrary key")
            .replace(BEHAVIOR_REFERENCE, "Not applicable because this private rename has no observable behavior."),
            encoding="utf-8",
        )
        self.assertTrue(any("must be Not applicable" in error for error in validate_ticket(ticket, expected_artifact=artifact)))

    def test_rejects_ticket_linking_a_different_artifact(self) -> None:
        ticket = self.write(GOOD_TICKET)
        errors = validate_ticket(ticket, expected_artifact=Path("expected-implementation-references.md"))
        self.assertTrue(any("does not match validated artifact" in error for error in errors))

    def test_accepts_repo_relative_link_to_validated_artifact(self) -> None:
        root = Path(tempfile.mkdtemp())
        artifact = root / ".research" / "example-implementation-references.md"
        artifact.parent.mkdir()
        artifact.write_text(FULL_ARTIFACT, encoding="utf-8")
        ticket = root / ".scratch" / "example" / "issues" / "01-example.md"
        ticket.parent.mkdir(parents=True)
        ticket.write_text(GOOD_TICKET, encoding="utf-8")
        self.assertEqual(validate_ticket(ticket, expected_artifact=artifact), [])

    def test_rejects_nonexistent_link_with_matching_basename(self) -> None:
        root = Path(tempfile.mkdtemp())
        artifact = root / "approved" / "example-implementation-references.md"
        artifact.parent.mkdir()
        artifact.write_text(FULL_ARTIFACT, encoding="utf-8")
        ticket = root / "issues" / "01-example.md"
        ticket.parent.mkdir()
        ticket.write_text(GOOD_TICKET, encoding="utf-8")
        errors = validate_ticket(ticket, expected_artifact=artifact)
        self.assertTrue(any("does not resolve to validated artifact" in error for error in errors))

    def test_rejects_unbound_remote_url_with_matching_basename(self) -> None:
        root = Path(tempfile.mkdtemp())
        artifact = root / "artifact.md"
        artifact.write_text(FULL_ARTIFACT, encoding="utf-8")
        ticket = root / "ticket.md"
        ticket.write_text(
            GOOD_TICKET.replace(
                "[Example implementation references](.research/example-implementation-references.md)",
                "[Example implementation references](https://wrong.example/artifact.md)",
            ),
            encoding="utf-8",
        )
        errors = validate_ticket(ticket, expected_artifact=artifact)
        self.assertTrue(any("exact expected reference" in error for error in errors))

    def test_requires_complete_ticket_shape_when_requested(self) -> None:
        ticket = self.write(GOOD_TICKET)
        errors = validate_ticket(ticket, require_complete=True)
        self.assertTrue(
            any("missing ticket section '## Implementation outline'" in error for error in errors)
        )

    def test_rejects_hollow_values(self) -> None:
        artifact = self.write(FULL_ARTIFACT.replace("The application owns durable truth and error recovery.", "-"))
        self.assertTrue(any("Ownership boundaries" in error for error in validate_artifact(artifact)))

        ticket = self.write(GOOD_TICKET.replace(DIRECT_REFERENCE, "-"))
        self.assertTrue(any("hollow or unresolved" in error for error in validate_ticket(ticket)))

    def test_accepts_complete_ticket_contract(self) -> None:
        self.assertEqual(validate_ticket(self.write(GOOD_TICKET)), [])


if __name__ == "__main__":
    unittest.main()
