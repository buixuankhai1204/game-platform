import importlib.util
import tempfile
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location("evidence", Path(__file__).parents[2] / "scripts" / "evidence.py")
evidence = importlib.util.module_from_spec(spec)
spec.loader.exec_module(evidence)

TASKS = """## T1 - One

- **Evidence:** `win-screen`, `phone-layout`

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
            self.assertEqual(evidence.problems(Path(folder), ["win-screen"]), [])
            self.assertEqual(len(evidence.problems(Path(folder), ["fake", "gone"])), 2)


if __name__ == "__main__":
    unittest.main()
