#!/usr/bin/env python3
import argparse
import re
import sys
from pathlib import Path

MAX_BYTES = 400_000
MAGIC = {".png": b"\x89PNG", ".jpg": b"\xff\xd8\xff"}


def declared(tasks_md, task):
    section = re.search(rf"(?ms)^## {re.escape(task)}\b.*?(?=^## |\Z)", tasks_md)
    line = section and re.search(r"(?ms)^- \*\*Evidence:\*\*(.*?)(?=^- |^#|^$|\Z)", section.group(0))
    if not line:
        return None
    return [n for n in re.findall(r"`([^`]+)`", line.group(1)) if n != "none"]


def task_ids(tasks_md):
    return re.findall(r"(?m)^## (T\d+[a-z]?)\b", tasks_md)


def pictures(folder):
    return sorted(p.stem for p in folder.glob("*") if p.suffix in MAGIC)


def problems(folders, names):
    found = []
    for name in names:
        places = (folder / f"{name}{ext}" for folder in folders for ext in MAGIC)
        image = next((place for place in places if place.is_file()), None)
        if not image:
            found.append(f"{name}: no screenshot in {folders[0]}")
        elif not image.read_bytes().startswith(MAGIC[image.suffix]):
            found.append(f"{name}: not a {image.suffix} image")
        elif image.stat().st_size > MAX_BYTES:
            found.append(f"{name}: larger than {MAX_BYTES // 1000} kB")
    return found


def main():
    parser = argparse.ArgumentParser(description="Check the declared screenshots of a whole epic, or of one task.")
    parser.add_argument("command", choices=["check"])
    parser.add_argument("--epic", required=True)
    parser.add_argument("--task", help="one task; without it, every task of the epic")
    parser.add_argument("--present", action="store_true", help="check only the pictures that are there, as during a task")
    parser.add_argument("--root", default=".")
    args = parser.parse_args()
    base = Path(args.root) / "docs/epics" / args.epic
    tasks_md = (base / "tasks.md").read_text(encoding="utf-8")
    found = []
    for task in [args.task] if args.task else task_ids(tasks_md):
        folder = base / "evidence" / task
        names = pictures(folder) if args.present else declared(tasks_md, task)
        if names is None:
            found.append(f"{task} has no Evidence line in tasks.md")
            continue
        missing = problems([folder] if args.present else [base / "evidence", folder], names)
        found += [f"{task}: {problem}" for problem in missing]
        if not missing:
            print(f"{task}: {len(names)} screenshots present")
    if found:
        sys.exit("\n".join(found))


if __name__ == "__main__":
    main()
