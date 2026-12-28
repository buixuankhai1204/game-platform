#!/usr/bin/env python3
import argparse
import re
import sys
from pathlib import Path

MAX_BYTES = 400_000
MAGIC = {".png": b"\x89PNG", ".jpg": b"\xff\xd8\xff"}


def declared(tasks_md, task):
    section = re.search(rf"(?ms)^## {re.escape(task)}\b.*?(?=^## |\Z)", tasks_md)
    line = section and re.search(r"(?m)^- \*\*Evidence:\*\*(.*)$", section.group(0))
    if not line:
        return None
    return [n for n in re.findall(r"`([^`]+)`", line.group(1)) if n != "none"]


def problems(folder, names):
    found = []
    for name in names:
        image = next((folder / f"{name}{ext}" for ext in MAGIC if (folder / f"{name}{ext}").is_file()), None)
        if not image:
            found.append(f"{name}: no screenshot in {folder}")
        elif not image.read_bytes().startswith(MAGIC[image.suffix]):
            found.append(f"{name}: not a {image.suffix} image")
        elif image.stat().st_size > MAX_BYTES:
            found.append(f"{name}: larger than {MAX_BYTES // 1000} kB")
    return found


def main():
    parser = argparse.ArgumentParser(description="Check that a task's declared screenshots exist.")
    parser.add_argument("command", choices=["check"])
    parser.add_argument("--epic", required=True)
    parser.add_argument("--task", required=True)
    parser.add_argument("--root", default=".")
    args = parser.parse_args()
    base = Path(args.root) / "docs/epics" / args.epic
    names = declared((base / "tasks.md").read_text(encoding="utf-8"), args.task)
    if names is None:
        sys.exit(f"{args.task} has no Evidence line in tasks.md")
    found = problems(base / "evidence" / args.task, names)
    if found:
        sys.exit("\n".join(found))
    print(f"{args.task}: {len(names)} screenshots present")


if __name__ == "__main__":
    main()
