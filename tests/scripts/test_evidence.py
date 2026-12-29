import importlib.util
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location("evidence", Path(__file__).parents[2] / "scripts" / "evidence.py")
evidence = importlib.util.module_from_spec(spec)
spec.loader.exec_module(evidence)

TASKS = """## T1 - One

- **Evidence:** `win-screen`,
  `phone-layout`
- **Out of scope:** `sound`

## T10 - Ten

- **Evidence:** `none` (only a refactor)
"""


class EvidenceTest(unittest.TestCase):
    def test_names_come_from_the_right_task(self):
        self.assertEqual(evidence.declared(TASKS, "T1"), ["win-screen", "phone-layout"])
        self.assertEqual(evidence.declared(TASKS, "T10"), [])
        self.assertIsNone(evidence.declared(TASKS, "T2"))

    def test_a_missing_or_fake_image_is_a_problem(self):
        with tempfile.TemporaryDirectory() as folder:
            Path(folder, "win-screen.png").write_bytes(b"\x89PNG....")
            Path(folder, "fake.png").write_bytes(b"text")
            self.assertEqual(evidence.problems([Path(folder)], ["win-screen"]), [])
            self.assertEqual(len(evidence.problems([Path(folder)], ["fake", "gone"])), 2)

    def test_a_task_needs_no_pictures_yet_but_those_it_has_are_checked(self):
        with tempfile.TemporaryDirectory() as root:
            epic = Path(root, "docs/epics/1-x")
            taken = epic / "evidence" / "T1"
            taken.mkdir(parents=True)
            (epic / "tasks.md").write_text(TASKS)

            def check(*options):
                command = [sys.executable, spec.origin, "check", "--root", root, "--epic", "1-x", *options]
                return subprocess.run(command, capture_output=True, text=True).returncode

            self.assertEqual(check("--task", "T1", "--present"), 0)
            (taken / "win-screen.png").write_bytes(b"text")
            self.assertEqual(check("--task", "T1", "--present"), 1)
            (taken / "win-screen.png").write_bytes(b"\x89PNG....")
            self.assertEqual(check("--task", "T1", "--present"), 0)
            self.assertEqual(check(), 1)
            (epic / "evidence" / "phone-layout.png").write_bytes(b"\x89PNG....")
            self.assertEqual(check(), 0)


if __name__ == "__main__":
    unittest.main()
