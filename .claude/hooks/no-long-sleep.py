#!/usr/bin/env python3
import json
import re
import sys

LONGEST_SECONDS = 2
SECONDS_IN = {"": 1, "s": 1, "m": 60, "h": 3600, "d": 86400}
HEREDOC = re.compile(r"<<-?[ \t]*(['\"]?)(\w+)\1([^\n]*)\n(?:.*?\n)??[ \t]*\2\b", re.S)
SLEEP = re.compile(r"(?:^|[;&|(){}\n]|\b(?:do|then|else)\b)[ \t]*(?:command[ \t]+)?sleep[ \t]+(\d*\.?\d+)([smhd]?)\b", re.M)
ADVICE = f"""Blocked: sleep of {{longest:g}} s; {LONGEST_SECONDS} s is the most. Waiting by the clock wastes time. Instead:
- tests, builds, scripts: run them directly with a timeout of up to 600000 ms; they return the moment they end
- several at once: a & b & wait
- longer than that: run_in_background, go on with other work, and you are told when it ends
- a server or a file: check every 0.5 s, with a limit of about 20 s
- GitHub checks of a task PR: do not wait for them"""


def longest_sleep(command):
    text = HEREDOC.sub(r"\3", command).replace("\\\n", " ")
    return max((float(n) * SECONDS_IN[unit] for n, unit in SLEEP.findall(text)), default=0)


def main():
    longest = longest_sleep(json.load(sys.stdin).get("tool_input", {}).get("command") or "")
    if longest > LONGEST_SECONDS:
        print(ADVICE.format(longest=longest), file=sys.stderr)
        sys.exit(2)


if __name__ == "__main__":
    main()
