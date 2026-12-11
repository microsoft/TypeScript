import pathlib
import unittest


ROOT = pathlib.Path(__file__).parents[3]


class WorkflowTests(unittest.TestCase):
    def test_publication_is_source_bound_and_globally_serialized(self):
        workflow = (ROOT / ".github/workflows/serverlog-publish.yml").read_text()
        self.assertIn("group: serverlog-publish\n", workflow)
        self.assertNotIn("group: serverlog-publish-${{", workflow)
        self.assertIn("cancel-in-progress: false", workflow)
        self.assertIn("queue: max", workflow)
        self.assertNotIn("workflow_dispatch:", workflow)
        self.assertIn("repository_dispatch:", workflow)
        self.assertIn("types: [serverlog-publish]", workflow)
        self.assertIn(
            "ref: ${{ github.event.client_payload.source_head_sha }}",
            workflow,
        )
        self.assertIn(
            "ref: ${{ github.event.repository.default_branch }}",
            workflow,
        )
        self.assertLess(
            workflow.index("- name: Checkout reviewed source-run validator"),
            workflow.index("- name: Verify source workflow run"),
        )
        self.assertLess(
            workflow.index("- name: Verify source workflow run"),
            workflow.index("- name: Checkout authenticated triage source"),
        )
        self.assertLess(
            workflow.index("- name: Checkout authenticated triage source"),
            workflow.index(
                "ref: ${{ github.event.client_payload.source_head_sha }}"
            ),
        )
        self.assertIn("fetch-depth: 1", workflow)
        for field in (
            "source_run_id",
            "source_run_attempt",
            "source_event",
            "source_ref",
            "source_head_sha",
            "expected_plan_sha256",
            "expected_bundle_sha256",
            "confirm_repository",
            "apply",
        ):
            self.assertIn(f"github.event.client_payload.{field}", workflow)
        self.assertIn('[[ "$APPLY" = "true" ]]', workflow)
        self.assertIn("verify-source-run", workflow)
        self.assertIn('--run-attempt "$SOURCE_RUN_ATTEMPT"', workflow)
        self.assertNotIn('[[ "$SOURCE_RUN_ID" =~', workflow)
        self.assertNotIn('[[ "$SOURCE_EVENT" =', workflow)
        self.assertNotIn(
            'actions/runs/$SOURCE_RUN_ID" >',
            workflow,
        )
        self.assertIn("EXPECTED_PUBLISHER_LOGIN: github-actions[bot]", workflow)
        self.assertIn("EXPECTED_PUBLISHER_ID: '41898282'", workflow)
        self.assertIn(
            '--expected-publisher-login "$EXPECTED_PUBLISHER_LOGIN"',
            workflow,
        )
        self.assertIn(
            'test "$CONFIRM_REPOSITORY" = "$GITHUB_REPOSITORY"',
            workflow,
        )

    def test_triage_uploads_only_curated_bounded_evidence(self):
        workflow = (ROOT / ".github/workflows/serverlog-triage.yml").read_text()
        self.assertNotIn("workflow_dispatch:", workflow)
        self.assertIn("repository_dispatch:", workflow)
        self.assertIn("types: [serverlog-backfill]", workflow)
        self.assertIn("github.event.client_payload.issue", workflow)
        self.assertIn("needs: normalize", workflow)
        self.assertIn("group: serverlog-triage-${{ needs.normalize.outputs.issue_key }}", workflow)
        self.assertIn('python3 tools/serverlog/service.py issue-key "$ISSUE"', workflow)
        normalize = workflow.split("  normalize:", 1)[1].split("  triage:", 1)[0]
        self.assertIn("github.event.issue.user.login == 'typescript-automation[bot]'", normalize)
        self.assertIn("github.event.sender.login == 'typescript-automation[bot]'", normalize)
        self.assertIn("issue_key: ${{ steps.issue.outputs.issue_key }}", normalize)
        self.assertIn(
            "SERVERLOG_COPILOT_AUTH_HELPER: ${{ vars.SERVERLOG_COPILOT_AUTH_HELPER }}",
            workflow,
        )
        self.assertIn('test -x "$SERVERLOG_COPILOT_AUTH_HELPER"', workflow)
        evidence = workflow.split("- name: Upload run evidence", 1)[1].split(
            "- name: Upload portable publication plan", 1
        )[0]
        portable = workflow.split("- name: Upload portable publication plan", 1)[1]
        self.assertNotIn("path: ${{ env.RUN_DIR }}\n", evidence)
        self.assertNotIn("/wt/", evidence)
        self.assertNotIn("/artifacts/", evidence)
        self.assertNotIn("/RepoResults", evidence)
        for path in (
            "/manifest.json",
            "/fetch.log",
            "/service.log",
            "/state.json",
            "/bugs.json",
            "/summary.md",
            "/triage/**",
            "/bugs/**",
        ):
            self.assertIn("${{ env.RUN_DIR }}" + path, evidence)
        self.assertIn("if-no-files-found: warn", evidence)
        self.assertIn(
            "if: ${{ always() && steps.publication.outcome == 'success' }}",
            portable,
        )


if __name__ == "__main__":
    unittest.main()
