#!/usr/bin/env python3
import argparse
import filecmp
import platform
import subprocess
import sys
import time
from pathlib import Path



def run(*cmd, cwd=None):
    return subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)


def git(cwd, *args):
    return run("git", *args, cwd=cwd).stdout.strip()


def main_checkout(cwd):
    common = git(cwd, "rev-parse", "--path-format=absolute", "--git-common-dir")
    return Path(common).parent


def clone(source, dest):
    flags = ["-Rpc"] if platform.system() == "Darwin" else ["-a", "--reflink=auto"]
    result = run("cp", *flags, str(source), str(dest))
    if result.returncode:
        sys.exit(result.stderr.strip())


def seed(args):
    worktree = Path(args.path).resolve()
    main = main_checkout(worktree)
    if worktree == main:
        sys.exit("seed is for a worktree, not the main checkout")
    source, dest = main / "node_modules", worktree / "node_modules"
    if dest.exists():
        print("node_modules: already there")
    elif not source.is_dir() or not filecmp.cmp(main / "package-lock.json", worktree / "package-lock.json", shallow=False):
        print("node_modules: missing or a different lock file in the main checkout, run npm ci")
    else:
        clone(source, dest)
        print("node_modules: cloned")


def worktrees(main):
    entry = {}
    for line in git(main, "worktree", "list", "--porcelain").splitlines() + [""]:
        if not line:
            if entry:
                yield entry
            entry = {}
            continue
        key, _, value = line.partition(" ")
        entry[key] = value


def removable(main, entry, idle_hours):
    path = Path(entry["worktree"])
    if main / ".claude/worktrees" not in path.parents or "locked" in entry or not path.is_dir():
        return None
    index = Path(git(path, "rev-parse", "--path-format=absolute", "--git-dir")) / "index"
    if index.exists() and time.time() - index.stat().st_mtime < idle_hours * 3600:
        return None
    changes = [
        line
        for line in git(path, "status", "--porcelain").splitlines()
        if not line.rstrip("/").endswith(("node_modules",))
    ]
    if changes:
        return None
    branch = entry.get("branch", "").removeprefix("refs/heads/")
    if branch and git(main, "config", f"branch.{branch}.merge").endswith(branch):
        if not git(main, "ls-remote", "--heads", "origin", branch):
            return "its branch is gone from origin"
    if run("git", "merge-base", "--is-ancestor", entry["HEAD"], "origin/main", cwd=main).returncode == 0:
        return "already in origin/main"
    return None


def gc(args):
    main = main_checkout(Path.cwd())
    run("git", "fetch", "-q", "--prune", "origin", cwd=main)
    for entry in worktrees(main):
        reason = removable(main, entry, args.idle_hours)
        if not reason:
            continue
        print(f"{'remove' if args.apply else 'would remove'} {Path(entry['worktree']).name}: {reason}")
        if args.apply:
            result = run("git", "worktree", "remove", "--force", entry["worktree"], cwd=main)
            if result.returncode:
                print(result.stderr.strip())
    if args.apply:
        git(main, "worktree", "prune")


def main():
    parser = argparse.ArgumentParser(prog="worktree")
    commands = parser.add_subparsers(dest="cmd", required=True)
    seeding = commands.add_parser("seed", help="give a worktree a copy-on-write clone of the main checkout's node_modules")
    seeding.add_argument("path")
    seeding.set_defaults(func=seed)
    collecting = commands.add_parser("gc", help="remove finished worktrees")
    collecting.add_argument("--apply", action="store_true")
    collecting.add_argument("--idle-hours", type=float, default=2)
    collecting.set_defaults(func=gc)
    args = parser.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
