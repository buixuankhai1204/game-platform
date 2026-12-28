import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).parents[2]
TEMPLATES = ROOT / ".claude/skills/pr-writeup/templates"


def check_body(head, body, draft="false"):
    env = {**os.environ, "PR_BODY": body, "PR_HEAD": head, "PR_DRAFT": draft}
    return subprocess.run([sys.executable, ROOT / "scripts/check-pr-body.py"], env=env, capture_output=True, text=True)


def filled(name):
    text = (TEMPLATES / name).read_text()
    text = text.replace("Closes #<issue number>", "Closes #12")
    return "\n".join("No runtime flow changes." if "<" in line else line for line in text.splitlines() if "Closes" not in line) + "\nCloses #12 T1\n```mermaid\nx\n```\n"


class PrBodyTest(unittest.TestCase):
    def test_every_template_has_the_sections_its_branch_needs(self):
        for name, head in (("issue-pr.md", "issue/12-x"), ("task-pr.md", "task/1-x/T1")):
            result = check_body(head, filled(name))
            self.assertEqual(result.returncode, 0, f"{name}: {result.stdout}")

    def test_an_unfilled_template_and_a_spec_stage_epic_marked_ready_are_refused(self):
        self.assertEqual(check_body("issue/12-x", (TEMPLATES / "issue-pr.md").read_text()).returncode, 1)
        spec = filled("epic-pr.md")
        self.assertEqual(check_body("epic/1-x", spec, "true").returncode, 0, check_body("epic/1-x", spec, "true").stdout)
        self.assertEqual(check_body("epic/1-x", spec, "false").returncode, 1)


class RiskTest(unittest.TestCase):
    def risk(self, path):
        with tempfile.TemporaryDirectory() as repo:
            def git(*args):
                subprocess.run(["git", "-C", repo, "-c", "user.name=t", "-c", "user.email=t@example.com", *args], check=True, capture_output=True)
            git("init", "-q", "-b", "main")
            git("commit", "-q", "--allow-empty", "-m", "base")
            file = Path(repo, path)
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_text("x\n")
            git("add", "-A")
            git("commit", "-q", "-m", "change")
            out = subprocess.run([sys.executable, ROOT / "scripts/pr-risk.py", "--repo", repo, "--base", "HEAD~1"], capture_output=True, text=True)
            return out.stdout.splitlines()[0]

    def test_hooks_are_high_game_code_is_medium_docs_are_low(self):
        self.assertEqual(self.risk(".claude/hooks/a.sh"), "risk: high")
        self.assertEqual(self.risk("package-lock.json"), "risk: high")
        self.assertEqual(self.risk("src/scenes/A.ts"), "risk: medium")
        self.assertEqual(self.risk("index.html"), "risk: medium")
        self.assertEqual(self.risk("docs/a.md"), "risk: low")


if __name__ == "__main__":
    unittest.main()
