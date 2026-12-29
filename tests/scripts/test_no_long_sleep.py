import importlib.util
import json
import subprocess
import sys
import unittest
from pathlib import Path

HOOK = Path(__file__).parents[2] / ".claude/hooks/no-long-sleep.py"
spec = importlib.util.spec_from_file_location("no_long_sleep", HOOK)
hook = importlib.util.module_from_spec(spec)
spec.loader.exec_module(hook)


class LongestSleepTest(unittest.TestCase):
    def test_a_sleep_is_found_wherever_the_shell_would_run_it(self):
        for command, seconds in {
            "sleep 170; cat log": 170,
            "npm test\nsleep 30": 30,
            "until grep -q done log; do sleep 5; done": 5,
            "for i in 1 2; do gh pr checks 1 || sleep 10; done": 10,
            "(sleep 1m) & wait": 60,
            "sleep 0.5 && sleep 3": 3,
        }.items():
            self.assertEqual(hook.longest_sleep(command), seconds, command)

    def test_text_that_only_mentions_sleep_is_not_a_sleep(self):
        for command in (
            'grep -rn "sleep 30" .claude',
            "cat > run.sh <<'E'\nsleep 60\nE",
            "npm run sleep 9",
            "echo asleep 10",
        ):
            self.assertEqual(hook.longest_sleep(command), 0, command)

    def test_a_long_sleep_is_refused_and_a_short_wait_for_a_server_is_not(self):
        def exit_code(command):
            call = json.dumps({"tool_input": {"command": command}})
            return subprocess.run([sys.executable, HOOK], input=call, capture_output=True, text=True).returncode

        self.assertEqual(exit_code("until [ -s log ]; do sleep 5; done"), 2)
        self.assertEqual(exit_code("for i in $(seq 40); do curl -sf localhost:5173 && break; sleep 0.5; done"), 0)
        self.assertEqual(exit_code("npm test"), 0)


if __name__ == "__main__":
    unittest.main()
