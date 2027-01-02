#!/usr/bin/env python3
import fcntl
import os
import re
import shutil
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from worktree import clone, main_checkout

SHARDS = 2
LEFT_OUT = {".git", ".claude", "dist", "dist-e2e", "test-results", "playwright-report"}
WHOLE_SUITE = ["npm", "run", "test:e2e", "--"]
COUNT = re.compile(r"^\s+(\d+) (passed|failed|flaky|skipped|did not run|interrupted)\b", re.M)


def copy_checkout(source, target):
    target.mkdir(parents=True)
    for entry in source.iterdir():
        if entry.name not in LEFT_OUT:
            clone(entry, target / entry.name)


def environment(source):
    evidence = os.environ.get("EVIDENCE_DIR")
    return {**os.environ, "EVIDENCE_DIR": str(source / evidence)} if evidence else None


def run_shard(command, source, home, shard):
    copy = home / f"{os.getpid()}-{shard}"
    try:
        copy_checkout(source, copy)
        with open(home / f"slot-{shard}", "w") as slot:
            fcntl.flock(slot, fcntl.LOCK_EX)
            started, load = time.monotonic(), os.getloadavg()[0]
            done = subprocess.run(
                [*command, f"--shard={shard}/{SHARDS}"],
                cwd=copy,
                env=environment(source),
                pass_fds=[slot.fileno()],
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
            )
            took = f"{time.monotonic() - started:.0f} s, load {load:.0f} to {os.getloadavg()[0]:.0f}"
        if done.returncode and (copy / "test-results").is_dir():
            shutil.copytree(copy / "test-results", source / "test-results" / f"shard-{shard}", dirs_exist_ok=True)
        return done.returncode, done.stdout, took
    finally:
        shutil.rmtree(copy, ignore_errors=True)


def totals(outputs):
    found = {}
    for output in outputs:
        for count, word in COUNT.findall(output):
            found[word] = found.get(word, 0) + int(count)
    return found


def run_split(command, source, home):
    home.mkdir(parents=True, exist_ok=True)
    shards = range(1, SHARDS + 1)
    with ThreadPoolExecutor(SHARDS) as pool:
        results = list(pool.map(lambda shard: run_shard(command, source, home, shard), shards))
    for shard, (code, output, took) in zip(shards, results):
        print(f"===== shard {shard}/{SHARDS}: exit {code}, {took}\n{output}")
    code = int(any(code for code, _, _ in results))
    counts = ", ".join(f"{count} {word}" for word, count in totals(output for _, output, _ in results).items())
    print(f"===== whole suite: exit {code}, {counts or 'no test counts found'}")
    return code


if __name__ == "__main__":
    here = Path.cwd()
    sys.exit(run_split(WHOLE_SUITE + sys.argv[1:], here, main_checkout(here) / ".claude/worktrees/.suite"))
