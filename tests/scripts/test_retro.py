import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

SCRIPTS = Path(__file__).parents[2] / "scripts"


def load(name, file):
    spec = importlib.util.spec_from_file_location(name, SCRIPTS / file)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


retro = load("retro", "retro.py")
merge_task = load("merge_task_for_retro", "merge-task.py")

MAJOR = {"verdict": "CHANGES_REQUESTED", "findings": [{"severity": "major", "file": "a.ts", "line": 3, "problem": "x --> <b> /Users/me/log.txt"}]}
CLEAN = {"verdict": "APPROVE", "findings": []}


def comment(body, own=True):
    return {"body": body, "viewerDidAuthor": own, "url": "https://github.com/o/r/pull/1#issuecomment-9"}


def pull(**changes):
    return {
        "number": 7, "title": "t", "createdAt": "2026-01-01T10:00:00Z", "mergedAt": "2026-01-01T10:30:00Z",
        "files": [{"path": "src/a.ts", "additions": 10, "deletions": 5}, {"path": "package-lock.json", "additions": 900, "deletions": 0}],
        "commits": [], "comments": [], **changes,
    }


def commit(at, headline="fix: y"):
    return {"committedDate": f"2026-01-01T{at}:00Z", "messageHeadline": headline}


def entry(kind, at, content, **message):
    return json.dumps({"type": kind, "timestamp": f"2026-01-01T{at}:00Z", "message": {"content": content, **message}})


class ReviewRoundsTest(unittest.TestCase):
    def folder(self, files):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        for name, report in files.items():
            path = Path(folder.name, name)
            path.parent.mkdir(exist_ok=True)
            path.write_text(json.dumps(report))
        return folder.name

    def test_rounds_are_read_in_number_order_with_loose_reports_first(self):
        folder = self.folder({"r10/code-reviewer.json": CLEAN, "r2/code-reviewer.json": MAJOR, "verifier.json": {"verdict": "PASS"}})
        rounds = retro.load_rounds(folder)
        self.assertEqual([list(r) for r in rounds], [["verifier"], ["code-reviewer"], ["code-reviewer"]])
        self.assertEqual(rounds[-1]["code-reviewer"], CLEAN)

    def test_a_merge_is_judged_on_the_latest_report_of_each_reviewer(self):
        folder = self.folder({"r1/code-reviewer.json": MAJOR, "r1/game-reviewer.json": CLEAN, "r2/code-reviewer.json": CLEAN})
        self.assertEqual(merge_task.load_reports(folder), {"code-reviewer": CLEAN, "game-reviewer": CLEAN})

    def test_a_record_survives_the_trip_through_a_comment_without_local_paths(self):
        body = retro.record_body([{"code-reviewer": MAJOR}, {"code-reviewer": CLEAN}])
        self.assertNotIn("/Users/me", body)
        rounds = retro.parse_record(retro.own_record([comment(body)]))
        self.assertEqual(rounds[0]["code-reviewer"]["findings"][0]["problem"], "x --> <b> (local file)")
        self.assertEqual(rounds[1]["code-reviewer"]["findings"], [])

    def test_a_record_written_by_someone_else_is_ignored(self):
        self.assertIsNone(retro.own_record([comment(retro.record_body([{"code-reviewer": MAJOR}]), own=False)]))


class FactsTest(unittest.TestCase):
    def test_rework_is_the_commits_and_red_ci_between_opening_and_merging(self):
        commits = [commit("09:50"), commit("10:10"), commit("10:20", "Merge branch 'main'")]
        runs = [
            {"conclusion": "failure", "headSha": "a", "createdAt": "2026-01-01T10:11:00Z"},
            {"conclusion": "failure", "headSha": "a", "createdAt": "2026-01-01T10:12:00Z"},
            {"conclusion": "failure", "headSha": "old", "createdAt": "2026-01-01T09:00:00Z"},
            {"conclusion": "cancelled", "headSha": "b", "createdAt": "2026-01-01T10:12:00Z"},
        ]
        facts = retro.pr_facts(pull(commits=commits), runs, [])
        self.assertEqual((facts["late_commits"], facts["red_heads"], facts["open_minutes"], facts["lines"]), (1, 1, 30, 15))

    def test_the_first_review_is_what_counts_as_clean(self):
        fixed = comment(retro.record_body([{"code-reviewer": MAJOR}, {"code-reviewer": CLEAN}]))
        facts = retro.pr_facts(pull(comments=[fixed]), [], [])
        self.assertEqual(facts["serious_by_round"], [1, 0])
        self.assertIn("clean in the first review: 0 of 1", retro.report([facts]))
        self.assertIn("#7: 1 blocking, major or failed in the first review", retro.report([facts]))

    def test_agent_time_leaves_out_waiting_for_the_next_message(self):
        lines = [
            entry("user", "10:00", "Epic: 1-x   Epic PR: #4   Task: T2 - y, after PR #9"),
            entry("assistant", "10:02", [{"type": "tool_use"}], id="m1", usage={"output_tokens": 5}),
            entry("assistant", "10:02", [], id="m1", usage={"output_tokens": 8}),
            entry("user", "10:07", [{"type": "tool_result"}]),
            entry("user", "11:00", "round 2"),
            entry("assistant", "11:01", [], id="m2", usage={"output_tokens": 2}),
            "half a li",
        ]
        self.assertEqual(retro.read_agent("implementer", lines), {"role": "implementer", "unit": "task/1-x/T2", "minutes": 8, "tokens": 10})

    def test_an_agent_is_matched_to_the_pr_it_worked_on(self):
        self.assertEqual(retro.unit_of("Review PR #21 (task T3 of epic 1-x)"), 21)
        issue = {"unit": retro.unit_of("Mode: issue\nIssue: #3 - Title")}
        self.assertTrue(retro.worked_on(issue, 8, "issue/3-slug"))
        self.assertFalse(retro.worked_on(issue, 8, "issue/31-slug"))
        self.assertFalse(retro.worked_on({"unit": None}, 8, "issue/3-slug"))

    def test_only_merged_work_without_the_label_waits_for_a_retrospective(self):
        prs = [
            {"number": 1, "headRefName": "issue/1-a", "labels": []},
            {"number": 2, "headRefName": "issue/2-b", "labels": [{"name": "retro: done"}]},
            {"number": 3, "headRefName": "retro/2026-01-01", "labels": []},
        ]
        self.assertEqual(retro.waiting(prs), [1])


if __name__ == "__main__":
    unittest.main()
