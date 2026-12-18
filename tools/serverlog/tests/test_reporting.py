import pathlib
import sys
import unittest

sys.path.insert(0, str(pathlib.Path(__file__).parents[1]))

from serverlog_service.reporting import render_summary  # noqa: E402


class ReportingTests(unittest.TestCase):
    def test_partial_run_does_not_report_zero_distinct_bugs(self):
        state = {
            "issue": "owner/repo#1",
            "phases": {"inventory": {"status": "complete"}},
            "manifest": {
                "tracking_issue": {"title": "report", "html_url": "https://example.test/1"},
                "build": {"id": 1},
                "compiler": {"sha": None, "resolution": "unknown"},
            },
            "inventory": [{"status": "classified"}],
            "provisional_bugs": [{"inventory_ids": ["one"]}],
            "bugs": [],
        }
        summary = render_summary(state)
        self.assertIn("Distinct bugs: **pending** (1 provisional clusters)", summary)
        self.assertNotIn("Distinct bugs: **0**", summary)

    def test_nonverifiable_bug_remains_actionable(self):
        state = {
            "issue": "owner/repo#1",
            "phases": {"triage": {"status": "complete"}},
            "manifest": {
                "tracking_issue": {
                    "title": "report",
                    "html_url": "https://example.test/1",
                },
                "build": {"id": 1},
                "compiler": {"sha": "a" * 40, "resolution": "fixture"},
            },
            "inventory": [],
            "bugs": [{
                "bug_id": "sl-blocked",
                "status": "live-repro",
                "verification_status": "blocked-verifier",
            }],
        }
        summary = render_summary(state)
        self.assertIn("## Actionable", summary)
        self.assertIn("`sl-blocked`: blocked-verifier", summary)


if __name__ == "__main__":
    unittest.main()
