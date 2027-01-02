import contextlib
import importlib.util
import io
import re
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

SCRIPTS = Path(__file__).parents[2] / "scripts"
sys.path.insert(0, str(SCRIPTS))
spec = importlib.util.spec_from_file_location("suite", SCRIPTS / "suite.py")
suite = importlib.util.module_from_spec(spec)
spec.loader.exec_module(suite)

SHARD = """
import os, sys, time
from pathlib import Path
shard = sys.argv[-1]
Path("test-results").mkdir()
Path("test-results/trace").write_text(shard)
evidence = os.environ.get("EVIDENCE_DIR")
if evidence: Path(evidence, shard[-3]).write_text(shard)
journal = open(os.environ["JOURNAL"], "a", buffering=1)
journal.write(f"start {shard}\\n")
time.sleep(0.3)
journal.write(f"end {shard}\\n")
print("  3 passed (1.0s)\\n  1 skipped")
sys.exit(shard == os.environ.get("BREAK"))
"""


class SuiteTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name).resolve()
        self.source, self.home = self.root / "checkout", self.root / "home"
        self.source.mkdir()
        (self.source / "shard.py").write_text(SHARD)
        (self.source / "dist-e2e").mkdir()

    def run_split(self, **env):
        said = io.StringIO()
        with mock.patch.dict("os.environ", {"JOURNAL": str(self.root / "journal"), **env}), contextlib.redirect_stdout(said):
            code = suite.run_split([sys.executable, "shard.py"], self.source, self.home)
        return code, said.getvalue()

    def test_the_counts_of_both_shards_are_added_and_no_copy_stays(self):
        code, said = self.run_split()
        self.assertEqual(code, 0)
        self.assertIn("whole suite: exit 0, 6 passed, 2 skipped", said)
        self.assertEqual(len(re.findall(r"exit 0, \d+ s, load \d+ to \d+\n", said)), 2)
        self.assertEqual(sorted(p.name for p in self.home.iterdir()), ["slot-1", "slot-2"])
        self.assertFalse((self.source / "test-results").exists())

    def test_one_failed_shard_fails_the_suite_and_leaves_its_traces(self):
        code, said = self.run_split(BREAK="--shard=2/2")
        self.assertEqual(code, 1)
        self.assertIn("shard 2/2: exit 1", said)
        self.assertEqual([p.name for p in (self.source / "test-results").iterdir()], ["shard-2"])

    def test_pictures_go_to_the_checkout_that_asked_for_them(self):
        (self.source / "pictures").mkdir()
        self.run_split(EVIDENCE_DIR="pictures")
        self.assertEqual(sorted(p.name for p in (self.source / "pictures").iterdir()), ["1", "2"])

    def test_two_suites_take_turns_in_each_slot(self):
        def once(pid):
            return suite.run_shard([sys.executable, "shard.py", str(pid)], self.source, self.home / str(pid), 1)

        with mock.patch.dict("os.environ", {"JOURNAL": str(self.root / "journal")}):
            for pid in (1, 2):
                (self.home / str(pid)).mkdir(parents=True)
            (self.home / "2/slot-1").symlink_to(self.home / "1/slot-1")
            (self.home / "1/slot-1").touch()
            with suite.ThreadPoolExecutor(2) as pool:
                list(pool.map(once, (1, 2)))
        lines = [line.split()[0] for line in (self.root / "journal").read_text().splitlines()]
        self.assertEqual(lines, ["start", "end", "start", "end"])


if __name__ == "__main__":
    unittest.main()
