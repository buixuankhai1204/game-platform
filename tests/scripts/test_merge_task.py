import importlib.util
import tempfile
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location("merge_task", Path(__file__).parents[2] / "scripts" / "merge-task.py")
merge_task = importlib.util.module_from_spec(spec)
spec.loader.exec_module(merge_task)

HEAD = "abc123"
GOOD = {
    "verifier": {"verdict": "PASS", "head": HEAD, "checks": [{"result": "pass"}, {"result": "skipped"}]},
    "code-reviewer": {"verdict": "APPROVE", "findings": [{"severity": "MINOR", "problem": "a naming nit"}]},
}


class MergeTaskTest(unittest.TestCase):
    def test_a_clean_set_of_reports_is_ready(self):
        self.assertEqual(merge_task.problems(GOOD, HEAD), [])

    def test_a_stale_verifier_an_open_major_or_a_missing_reviewer_blocks_the_merge(self):
        stale = {**GOOD, "verifier": {**GOOD["verifier"], "head": "old"}}
        self.assertTrue(any("PR head" in p for p in merge_task.problems(stale, HEAD)))
        major = {**GOOD, "game-reviewer": {"verdict": "CHANGES_REQUESTED", "findings": [{"severity": "major", "file": "a.ts", "line": 3}]}}
        self.assertTrue(any("open major" in p for p in merge_task.problems(major, HEAD)))
        self.assertTrue(any("code-reviewer" in p for p in merge_task.problems({"verifier": GOOD["verifier"]}, HEAD)))

    def test_a_red_base_blocks_the_merge_until_a_newer_run_passes(self):
        def runs(*conclusions):
            return [{"conclusion": c, "headSha": "abcdef1234"} for c in conclusions]

        self.assertEqual(len(merge_task.base_problems(runs("failure", "success"), "epic/1-x")), 1)
        self.assertEqual(len(merge_task.base_problems(runs("", "cancelled", "timed_out", "success"), "epic/1-x")), 1)
        self.assertEqual(merge_task.base_problems(runs("cancelled", "success", "failure"), "epic/1-x"), [])
        self.assertEqual(merge_task.base_problems([], "epic/1-x"), [])

    def test_only_a_merge_into_main_waits_for_ci(self):
        self.assertTrue(merge_task.waits_for_ci("main"))
        self.assertFalse(merge_task.waits_for_ci("epic/1-x"))

    def test_a_fenced_report_is_read_and_its_text_cannot_break_the_table(self):
        with tempfile.TemporaryDirectory() as folder:
            Path(folder, "code-reviewer.json").write_text('```json\n{"verdict": "APPROVE", "findings": [{"severity": "MINOR", "problem": "`<id>` | TODO"}]}\n```')
            row = merge_task.review_section(merge_task.load_reports(folder), {}).splitlines()[-2]
        self.assertEqual(row, "| code-reviewer | 1 minor, not fixed: `'<id>' / TODO` | APPROVE |")

    def test_a_task_pr_without_its_worktree_is_refused(self):
        self.assertEqual(len(merge_task.evidence_problems("task/1-x/T1", None)), 1)

    def test_the_review_section_replaces_the_old_one_and_keeps_its_neighbours(self):
        body = "## Verification\n\nx\n\n## Review\n\n| old |\n\n## Risk and rollback\n\nfine\n"
        out = merge_task.replace_review(body, merge_task.review_section(GOOD, {"code-reviewer": "round 1: one MAJOR, fixed"}))
        self.assertIn("1 checks pass, 1 skipped", out)
        self.assertIn("round 1: one MAJOR, fixed; 1 minor, not fixed: `a naming nit`", out)
        self.assertNotIn("| old |", out)
        self.assertTrue(out.index("## Verification") < out.index("## Review") < out.index("## Risk and rollback"))


if __name__ == "__main__":
    unittest.main()
