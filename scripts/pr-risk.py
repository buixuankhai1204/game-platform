#!/usr/bin/env python3
import argparse
import fnmatch
import json
import re
import subprocess
import sys

LEVELS = ["low", "medium", "high"]

HIGH_PATHS = [
    (".github/workflows/*", "CI and automation"),
    (".claude/settings.json", "agent permissions and hooks"),
    (".claude/hooks/*", "agent permissions and hooks"),
    ("package.json", "dependencies or build scripts"),
    ("package-lock.json", "dependencies that ship"),
    ("scripts/assets.mjs", "asset license gate"),
    ("scripts/pr-risk.py", "merge risk rules"),
]

MEDIUM_PATHS = [
    ("public/assets/*", "shipped assets and their licenses"),
    ("src/*", "game behaviour"),
    ("index.html", "game page"),
    ("*.config.*", "build and test configuration"),
    (".claude/*", "agent instructions"),
    ("scripts/*", "repository scripts"),
]

NOT_COUNTED = ["package-lock.json", "public/assets/maps/*"]


def git(repo, *args):
    return subprocess.run(["git", "-C", repo, *args], check=True, capture_output=True, text=True).stdout


def matches(path, pattern):
    return fnmatch.fnmatch(path, pattern) or fnmatch.fnmatch(path, pattern.rstrip("*") + "**")


def classify(repo, base, head):
    numstat = git(repo, "diff", "--numstat", f"{base}...{head}")
    files = []
    counted = []
    lines = 0
    doc_lines = 0
    for row in numstat.splitlines():
        added, deleted, path = row.split("\t", 2)
        if " => " in path:
            path = re.sub(r"\{[^}]*=> ([^}]*)\}", r"\1", path).split(" => ")[-1]
        files.append(path)
        if added == "-" or any(fnmatch.fnmatch(path, p) for p in NOT_COUNTED):
            continue
        counted.append(path)
        if path.startswith("docs/") or path.endswith(".md"):
            doc_lines += int(added) + int(deleted)
        else:
            lines += int(added) + int(deleted)

    level = 0
    reasons = []

    def raise_to(lvl, why):
        nonlocal level
        level = max(level, LEVELS.index(lvl))
        if all(why != r for _, r in reasons):
            reasons.append((LEVELS.index(lvl), why))

    for path in files:
        hit = next((why for pat, why in HIGH_PATHS if matches(path, pat)), None)
        if hit:
            raise_to("high", f"{hit}: `{path}`")
            continue
        hit = next((why for pat, why in MEDIUM_PATHS if matches(path, pat)), None)
        if hit:
            raise_to("medium", f"{hit}: `{path}`")

    if lines > 400:
        size = "L"
        raise_to("high", f"{lines} changed lines is more than one reviewable PR")
    elif lines > 150:
        size = "M"
        raise_to("medium", f"{lines} changed lines")
    else:
        size = "S"

    ordered = [why for _, why in sorted(reasons, key=lambda r: -r[0])]
    if not ordered:
        ordered.append("no sensitive path, small change")
    return {"risk": LEVELS[level], "size": size, "lines": lines, "doc_lines": doc_lines,
            "files": len(files), "reasons": ordered}


def main():
    parser = argparse.ArgumentParser(
        description="Classify a change's merge risk from the paths and size of its diff. "
        "Run it from the default branch's copy so a change cannot lower its own risk.",
    )
    parser.add_argument("--repo", default=".", help="checkout to diff in (default: current directory)")
    parser.add_argument("--base", default="origin/main")
    parser.add_argument("--head", default="HEAD")
    parser.add_argument("--format", choices=("text", "json", "md"), default="text")
    args = parser.parse_args()

    result = classify(args.repo, args.base, args.head)
    if args.format == "json":
        print(json.dumps(result, indent=2))
    elif args.format == "md":
        print(f"**Risk: {result['risk']}** · size {result['size']} ({result['lines']} changed code lines, {result['doc_lines']} doc lines, {result['files']} files)")
        print()
        for r in result["reasons"]:
            print(f"- {r}")
    else:
        print(f"risk: {result['risk']}")
        print(f"size: {result['size']} ({result['lines']} code lines, {result['doc_lines']} doc lines, {result['files']} files)")
        for r in result["reasons"]:
            print(f"- {r}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
