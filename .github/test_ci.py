import unittest

from ci import jobs_for, verify


class PathSelection(unittest.TestCase):
    def test_only_affected_jobs_are_required(self):
        all_jobs = {"backend", "frontend", "integration"}
        for path, expected in [
            ("docs/PLAN.md", set()),
            ("backend/tests/test_health.py", {"backend"}),
            ("frontend/tests/api.test.ts", {"frontend"}),
            ("frontend/app/page.tsx", {"frontend", "integration"}),
            ("backend/migrations/env.py", {"backend", "integration"}),
            ("backend/app/main.py", all_jobs),
            ("compose.yaml", all_jobs),
            ("compose.e2e.yaml", all_jobs),
            ("backend/tests/fixtures/cards.json", all_jobs),
            ("backend/tests/seed.py", all_jobs),
            (".github/workflows/ci.yml", all_jobs),
        ]:
            with self.subTest(path=path):
                self.assertEqual(jobs_for([path]), expected)

    def test_changes_from_multiple_packages_are_combined(self):
        paths = ["frontend/tests/api.test.ts", "backend/tests/conftest.py"]
        self.assertEqual(jobs_for(paths), {"frontend", "backend"})


class RequiredChecks(unittest.TestCase):
    def setUp(self):
        self.needs = {
            "changes": {
                "result": "success",
                "outputs": {
                    "backend": "true",
                    "frontend": "false",
                    "integration": "true",
                },
            },
            "gitleaks": {"result": "success"},
            "backend": {"result": "success"},
            "frontend": {"result": "skipped"},
            "integration": {"result": "success"},
        }

    def test_only_unrequested_checks_may_be_skipped(self):
        verify(self.needs)

    def test_missing_or_unsuccessful_required_jobs_block_merging(self):
        for job in ("changes", "gitleaks", "backend", "integration"):
            for result in ("cancelled", "failure", "skipped", None):
                with (
                    self.subTest(job=job, result=result),
                    self.assertRaises(SystemExit),
                ):
                    needs = self.needs.copy()
                    if result is None:
                        del needs[job]
                    else:
                        needs[job] = {**needs[job], "result": result}
                    verify(needs)

    def test_missing_selection_output_cannot_silently_skip_a_check(self):
        del self.needs["changes"]["outputs"]["frontend"]
        with self.assertRaises(SystemExit):
            verify(self.needs)
