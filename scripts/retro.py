#!/usr/bin/env python3
import argparse
import json
import re
import statistics
import subprocess
import sys
from datetime import datetime
from pathlib import Path

RECORD = "<!-- ai-review-record "
DONE_LABEL = "retro: done"
SERIOUS = {"BLOCKING", "MAJOR"}
CHECKERS = {"verifier", "code-reviewer", "game-reviewer", "asset-reviewer"}
GUIDE_LINES = 400
SLOW_FACTOR = 2
NOT_COUNTED = ("package-lock.json", "public/assets/maps/", "docs/epics/")
PR_FIELDS = "number,title,headRefName,createdAt,mergedAt,files,commits,comments"


def gh(*args, timeout=30):
    try:
        result = subprocess.run(["gh", *args], capture_output=True, text=True, timeout=timeout)
    except subprocess.TimeoutExpired:
        sys.exit(f"gh {' '.join(args[:3])}: no answer in {timeout} seconds")
    if result.returncode:
        sys.exit(f"gh {' '.join(args[:3])}: {result.stderr.strip()}")
    return result.stdout


def gh_json(*args, timeout=30):
    return json.loads(gh(*args, timeout=timeout) or "[]")


def moment(text):
    return datetime.fromisoformat(text.replace("Z", "+00:00"))


def minutes(start, end):
    return (end - start).total_seconds() / 60


def read_report(path):
    text = path.read_text()
    try:
        return json.loads(text[text.index("{") : text.rindex("}") + 1])
    except ValueError:
        sys.exit(f"{path} is not a JSON report")


def load_rounds(directory):
    numbered = [p for p in Path(directory).glob("r*") if p.is_dir() and p.name[1:].isdigit()]
    folders = [Path(directory), *sorted(numbered, key=lambda p: int(p.name[1:]))]
    rounds = [{p.stem: read_report(p) for p in sorted(folder.glob("*.json"))} for folder in folders]
    return [reports for reports in rounds if reports]


def without_local_paths(text):
    return re.sub(r"(?:/private)?/(?:tmp|Users|home|var)/[^\s,;)\"'`]*", "(local file)", str(text))


def slim(report):
    findings = [
        {
            "severity": str(f.get("severity", "")).upper(),
            "file": without_local_paths(f.get("file", "")),
            "line": f.get("line", 0),
            "problem": without_local_paths(f.get("problem", f.get("summary", "")))[:300],
        }
        for f in report.get("findings", [])
    ]
    failed = [without_local_paths(c.get("cmd", ""))[:120] for c in report.get("checks", []) if c.get("result") == "fail"]
    return {"verdict": report.get("verdict", "?"), "findings": findings, "failed": failed}


def cell(text):
    return "`" + " ".join(str(text).replace("`", "'").replace("|", "/").split()) + "`"


def record_body(rounds):
    slimmed = [{name: slim(report) for name, report in reports.items()} for reports in rounds]
    data = json.dumps(slimmed, separators=(",", ":")).replace(">", "\\u003e").replace("<", "\\u003c")
    rows = []
    for number, reports in enumerate(slimmed, 1):
        for name, report in reports.items():
            problems = [(f["severity"], f["problem"]) for f in report["findings"]]
            problems += [("FAILED", command) for command in report["failed"]]
            for severity, problem in problems or [("none", report["verdict"])]:
                rows.append(f"| {number} | {name} | {severity} | {cell(problem)} |")
    table = "\n".join(["| Round | Reviewer | Severity | Finding |", "|---|---|---|---|", *rows])
    summary = f"Review record: {len(rounds)} round{'s' if len(rounds) != 1 else ''}"
    return f"{RECORD}{data} -->\n<details><summary>{summary}</summary>\n\n{table}\n\n</details>\n"


def own_record(comments):
    for comment in reversed(comments):
        if comment.get("viewerDidAuthor") and comment["body"].startswith(RECORD):
            return comment
    return None


def parse_record(comment):
    return json.loads(comment["body"][len(RECORD) :].split(" -->", 1)[0]) if comment else []


def record(args):
    rounds = load_rounds(args.reports)
    if not rounds:
        sys.exit(f"no reports in {args.reports}")
    body = record_body(rounds)
    if args.dry_run:
        print(body)
        return
    existing = own_record(gh_json("pr", "view", str(args.pr), "--json", "comments")["comments"])
    if existing:
        comment_id = existing["url"].rsplit("-", 1)[-1]
        gh("api", "-X", "PATCH", f"repos/{{owner}}/{{repo}}/issues/comments/{comment_id}", "-f", f"body={body}")
    else:
        gh("pr", "comment", str(args.pr), "--body", body)
    print(f"recorded {len(rounds)} review rounds on #{args.pr}")


def unit_of(prompt):
    epic = re.search(r"^Epic: (\S+)", prompt, re.M)
    task = re.search(r"^(?:Epic: .*)?\bTask: (T\w+)", prompt, re.M)
    if epic and task:
        return f"task/{epic.group(1)}/{task.group(1)}"
    issue = re.search(r"^Issue: #(\d+)", prompt, re.M)
    if issue:
        return f"issue/{issue.group(1)}-"
    pr = re.search(r"\bPR:? #(\d+)", prompt)
    if pr:
        return int(pr.group(1))
    early = re.search(r"\btask (T\w+) of epic (\S+)", prompt)
    return f"task/{early.group(2)}/{early.group(1)}" if early else None


def text_of(content):
    if isinstance(content, str):
        return content
    return "\n".join(part.get("text", "") for part in content if isinstance(part, dict) and part.get("type") == "text")


def is_tool_result(content):
    return isinstance(content, list) and any(isinstance(p, dict) and p.get("type") == "tool_result" for p in content)


def read_agent(role, lines):
    prompt, previous, active, usage = None, None, 0.0, {}
    for line in lines:
        try:
            entry = json.loads(line)
        except ValueError:
            continue
        if entry.get("type") not in ("user", "assistant") or not entry.get("timestamp"):
            continue
        message = entry.get("message") or {}
        content = message.get("content") or ""
        now = moment(entry["timestamp"])
        if entry["type"] == "user" and prompt is None:
            prompt = text_of(content)
        waited_for_a_message = entry["type"] == "user" and not is_tool_result(content)
        if previous and not waited_for_a_message:
            active += max(0.0, minutes(previous, now))
        previous = now
        if entry["type"] == "assistant":
            usage[message.get("id")] = message.get("usage") or {}
    tokens = sum(u.get("output_tokens") or 0 for u in usage.values())
    return {"role": role, "unit": unit_of(prompt or ""), "minutes": active, "tokens": tokens}


def transcript_folders():
    common = subprocess.run(["git", "rev-parse", "--path-format=absolute", "--git-common-dir"], capture_output=True, text=True)
    slug = re.sub(r"[^A-Za-z0-9]", "-", str(Path(common.stdout.strip()).parent))
    projects = Path.home() / ".claude/projects"
    return [projects / slug, *projects.glob(f"{slug}--claude-worktrees-*")]


def read_agents(folders):
    agents = []
    for folder in folders:
        for meta in sorted(folder.glob("*/subagents/*.meta.json")):
            transcript = meta.with_name(meta.name.replace(".meta.json", ".jsonl"))
            if not transcript.is_file():
                continue
            role = json.loads(meta.read_text()).get("agentType", "")
            if role == "implementer" or role in CHECKERS:
                with transcript.open() as lines:
                    agents.append(read_agent(role, lines))
    return agents


def worked_on(agent, number, branch):
    unit = agent["unit"]
    if isinstance(unit, str) and unit.startswith("issue/"):
        return branch.startswith(unit)
    return unit in (number, branch)


def serious(report):
    findings = [f for f in report["findings"] if f["severity"] in SERIOUS]
    return len(findings) + len(report["failed"])


def pr_facts(pr, runs, agents):
    opened, merged = moment(pr["createdAt"]), moment(pr["mergedAt"]) if pr.get("mergedAt") else None
    late = [
        c for c in pr["commits"]
        if moment(c["committedDate"]) > opened and not c["messageHeadline"].startswith("Merge ")
    ]
    red = {
        r["headSha"] for r in runs
        if r["conclusion"] in ("failure", "timed_out")
        and moment(r["createdAt"]) >= opened and (not merged or moment(r["createdAt"]) <= merged)
    }
    rounds = parse_record(own_record(pr["comments"]))
    return {
        "number": pr["number"],
        "title": pr["title"],
        "lines": sum(f["additions"] + f["deletions"] for f in pr["files"] if not f["path"].startswith(NOT_COUNTED)),
        "open_minutes": minutes(opened, merged) if merged else None,
        "late_commits": len(late),
        "red_heads": len(red),
        "rounds": len(rounds),
        "serious_by_round": [sum(serious(r) for r in reports.values()) for reports in rounds],
        "agents": agents,
    }


def total(agents, key, roles=None):
    return sum(a[key] for a in agents if roles is None or a["role"] in roles)


def signals(facts):
    found = []
    build = [total(f["agents"], "minutes", {"implementer"}) for f in facts if f["agents"]]
    check = [total(f["agents"], "minutes", CHECKERS) for f in facts if f["agents"]]
    for f in facts:
        name = f"#{f['number']}"
        if f["serious_by_round"] and f["serious_by_round"][0]:
            found.append(f"{name}: {f['serious_by_round'][0]} blocking, major or failed in the first review")
        if f["rounds"] > 2:
            found.append(f"{name}: {f['rounds']} review rounds")
        if f["late_commits"] > 1:
            found.append(f"{name}: {f['late_commits']} commits after the PR opened")
        if f["red_heads"]:
            found.append(f"{name}: CI failed on {f['red_heads']} commit(s) that passed locally or were not checked")
        if f["lines"] > GUIDE_LINES:
            found.append(f"{name}: {f['lines']} changed lines, the guide is {GUIDE_LINES}")
        for label, roles, all_minutes in (("building", {"implementer"}, build), ("checking", CHECKERS, check)):
            spent = total(f["agents"], "minutes", roles)
            if len(all_minutes) > 3 and spent > SLOW_FACTOR * statistics.median(all_minutes):
                found.append(f"{name}: {spent:.0f} min {label}, the median is {statistics.median(all_minutes):.0f}")
    unrecorded = [f"#{f['number']}" for f in facts if not f["rounds"]]
    if unrecorded:
        found.append(f"no review record, read the Review section instead: {', '.join(unrecorded)}")
    return found


def report(facts):
    out = [
        "| PR | Lines | Open to merge | Commits after opening | CI red | Serious per review round | Build min | Check min | Output tokens |",
        "|---|---|---|---|---|---|---|---|---|",
    ]
    for f in facts:
        wait = f"{f['open_minutes']:.0f} min" if f["open_minutes"] is not None else "open"
        per_round = ", ".join(map(str, f["serious_by_round"])) or "no record"
        if f["agents"]:
            build, check = (f"{total(f['agents'], 'minutes', r):.0f}" for r in ({"implementer"}, CHECKERS))
            tokens = f"{total(f['agents'], 'tokens') / 1000:.0f}k"
        else:
            build = check = tokens = "?"
        out.append(f"| #{f['number']} | {f['lines']} | {wait} | {f['late_commits']} | {f['red_heads']} | {per_round} | {build} | {check} | {tokens} |")
    reviewed = [f for f in facts if f["rounds"]]
    timed = [f for f in facts if f["agents"]]
    waits = [f["open_minutes"] for f in facts if f["open_minutes"] is not None]
    clean = sum(1 for f in reviewed if not f["serious_by_round"][0])
    out += ["", f"- PRs: {len(facts)}"]
    if waits:
        out.append(f"- median open to merge: {statistics.median(waits):.0f} min")
    out.append(f"- clean in the first review: {clean} of {len(reviewed)} with a record")
    out.append(f"- PRs with a red CI commit: {sum(1 for f in facts if f['red_heads'])} of {len(facts)}")
    if timed:
        agents = [a for f in timed for a in f["agents"]]
        out.append(
            f"- agent work per PR: {total(agents, 'minutes', {'implementer'}) / len(timed):.0f} min building, "
            f"{total(agents, 'minutes', CHECKERS) / len(timed):.0f} min checking, "
            f"{total(agents, 'tokens') / len(timed) / 1000:.0f}k output tokens"
        )
    out += ["", "Worth a look:", *(f"- {s}" for s in signals(facts) or ["nothing stands out"])]
    return "\n".join(out)


def facts(args):
    numbers = set(args.prs)
    if args.epic:
        merged = gh_json("pr", "list", "--state", "merged", "--base", f"epic/{args.epic}", "--limit", "200", "--json", "number")
        numbers |= {p["number"] for p in merged}
    if not numbers:
        sys.exit("no merged PRs to report on")
    unclaimed = read_agents(args.transcripts or transcript_folders())
    collected = []
    for number in sorted(numbers):
        pr = gh_json("pr", "view", str(number), "--json", PR_FIELDS)
        runs = gh_json("run", "list", "--branch", pr["headRefName"], "--limit", "100", "--json", "conclusion,headSha,createdAt")
        mine = [a for a in unclaimed if worked_on(a, number, pr["headRefName"])]
        unclaimed = [a for a in unclaimed if a not in mine]
        collected.append(pr_facts(pr, runs, mine))
    print(report(collected))


def waiting(prs):
    return [
        p["number"] for p in prs
        if not p["headRefName"].startswith("retro/") and DONE_LABEL not in {label["name"] for label in p["labels"]}
    ]


def pending(args):
    prs = gh_json("pr", "list", "--state", "merged", "--base", "main", "--limit", "30", "--json", "number,headRefName,labels", timeout=args.timeout)
    print(" ".join(f"#{n}" for n in sorted(waiting(prs))))


def main():
    parser = argparse.ArgumentParser(description="Keep and read the facts a retrospective needs.")
    commands = parser.add_subparsers(required=True)
    recording = commands.add_parser("record", help="keep every review round of a PR as a comment on it")
    recording.add_argument("pr", type=int)
    recording.add_argument("--reports", required=True, help="directory with r<round>/<agent>.json, or <agent>.json")
    recording.add_argument("--dry-run", action="store_true")
    recording.set_defaults(func=record)
    reading = commands.add_parser("facts", help="time, rework, CI and agent cost of merged PRs")
    reading.add_argument("prs", type=int, nargs="*")
    reading.add_argument("--epic", help="every PR merged into epic/<id>")
    reading.add_argument("--transcripts", type=Path, action="append", help="agent transcripts, if not the usual folder")
    reading.set_defaults(func=facts)
    listing = commands.add_parser("pending", help="PRs merged into main without a retrospective")
    listing.add_argument("--timeout", type=float, default=30, help="seconds to wait for GitHub")
    listing.set_defaults(func=pending)
    args = parser.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
