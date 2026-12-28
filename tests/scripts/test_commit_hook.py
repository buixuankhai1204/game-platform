import importlib.util
import os
import tempfile
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location("hook", Path(__file__).parents[2] / ".claude/hooks/pre-commit-check.py")
hook = importlib.util.module_from_spec(spec)
spec.loader.exec_module(hook)


class CommitDirsTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.home = os.path.realpath(folder.name)
        self.other = os.path.join(self.home, "work tree")
        os.mkdir(self.other)

    def dirs(self, command):
        return hook.commit_dirs(command, self.home, {"HOME": self.home})

    def test_the_checkout_is_the_one_the_commit_runs_in(self):
        for command in (
            f'cd "{self.other}" && git commit -m x',
            f'W="{self.other}"; cd "$W" && git add -A && git commit -m x',
            f'git -C "{self.other}" commit -m x',
            f'cat > note <<EOF && cd -- "{self.other}" && git commit -m x\nit\'s a note\nEOF',
            f'# don\'t stop\ncd "{self.other}" && git commit -m x',
            f'cd "{self.other}"\nexport A=1 B=2\ngit commit -q -m "it\'s done; cd /"',
        ):
            self.assertEqual(self.dirs(command), [self.other], command)

    def test_other_folders_in_the_command_do_not_count(self):
        for command in (
            "git commit -m x && cd /",
            f'git -C "{self.other}" status && git commit -m x',
            f'(cd "{self.other}" && ls); git commit -m x',
            "git commit -m \"$(cat <<'EOF'\ndon't cd / here\nEOF\n)\"",
        ):
            self.assertEqual(self.dirs(command), [self.home], command)

    def test_a_folder_that_cannot_be_read_blocks_instead_of_guessing(self):
        for command in ("cd $UNKNOWN && git commit", "cd $(mktemp -d) && git commit", "git -C /no/such commit"):
            with self.assertRaises(hook.Unreadable, msg=command):
                self.dirs(command)

    def test_commands_that_do_not_commit_are_ignored(self):
        self.assertEqual(self.dirs("git log --grep commit; echo git commit"), [])


if __name__ == "__main__":
    unittest.main()
