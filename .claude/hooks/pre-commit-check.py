#!/usr/bin/env python3
import json
import os
import re
import shlex
import subprocess
import sys

HEREDOC = re.compile(r"<<-?[ \t]*(['\"]?)(\w+)\1([^\n]*)\n(?:.*?\n)??[ \t]*\2\b", re.S)
COMMENT = re.compile(r"(?m)^[ \t]*#.*$")
COMMIT = re.compile(r"\bgit\b[^\n;|&]*\bcommit\b")
VARIABLE = re.compile(r"\$(?:\{(\w+)\}|(\w+))")
ASSIGNMENT = re.compile(r"(\w+)=(.*)", re.S)
PUNCTUATION = ";&|()\n"


class Unreadable(Exception):
    pass


def segments(command):
    text = COMMENT.sub("", HEREDOC.sub(r"\3", command)).replace("\\\n", " ")
    lexer = shlex.shlex(text, posix=True, punctuation_chars=PUNCTUATION)
    lexer.whitespace = " \t\r"
    lexer.whitespace_split = True
    lexer.commenters = ""
    words = []
    for token in lexer:
        if token and all(c in PUNCTUATION for c in token):
            yield words
            words = []
            for c in token:
                if c in "()":
                    yield c
        else:
            words.append(token)
    yield words


def expand(word, variables):
    def value(match):
        name = match.group(1) or match.group(2)
        if variables.get(name) is None:
            raise Unreadable(f"${name} is not known here")
        return variables[name]

    if "$(" in word or "`" in word:
        raise Unreadable(f"{word} is computed")
    return os.path.expanduser(VARIABLE.sub(value, word))


def assign(word, variables):
    name, value = ASSIGNMENT.fullmatch(word).groups()
    try:
        variables[name] = expand(value, variables)
    except Unreadable:
        variables[name] = None


def commit_dirs(command, cwd, environ=os.environ):
    here, stack, variables, found = cwd, [], dict(environ), []
    for part in segments(command):
        if part == "(":
            stack.append(here)
            continue
        if part == ")":
            here = stack.pop() if stack else here
            continue
        words = list(part)
        while words and (words[0] in ("export", "then", "do", "else", "{", "!", "time") or ASSIGNMENT.fullmatch(words[0])):
            if ASSIGNMENT.fullmatch(words[0]):
                assign(words[0], variables)
            words.pop(0)
        if words[:2] == ["cd", "--"]:
            words.pop(1)
        if words[:1] == ["cd"]:
            try:
                target = expand(words[1], variables) if len(words) > 1 else os.path.expanduser("~")
                here = None if here is None and not os.path.isabs(target) else os.path.join(here or "/", target)
            except Unreadable:
                here = None
        if words[:1] != ["git"]:
            continue
        where, rest = here, words[1:]
        while rest and rest[0].startswith("-"):
            if rest[0] == "-C" and len(rest) > 1:
                target = expand(rest[1], variables) if "commit" in rest else ""
                where = target if os.path.isabs(target) else where and os.path.join(where, target)
            rest = rest[2 if rest[0] in ("-C", "-c") else 1:]
        if rest[:1] == ["commit"]:
            if not where or not os.path.isdir(where):
                raise Unreadable("the folder it runs in is not known, or does not exist yet")
            found.append(os.path.normpath(where))
    return list(dict.fromkeys(found))


def scripts_for(paths):
    scripts = []
    if any(re.search(r"\.(ts|mts|mjs|js|json|html|yml|yaml|css)$", p) for p in paths):
        scripts += ["lint", "format:check", "typecheck"]
    if any(p.startswith("public/assets/") for p in paths):
        scripts.append("check:assets")
    if any(p.startswith("src/") or p == "docs/scenes.md" for p in paths):
        scripts.append("check:scenes")
    return scripts


def check(folder):
    def git(*args):
        return subprocess.run(["git", "-C", folder, *args], capture_output=True, text=True).stdout

    root = git("rev-parse", "--show-toplevel").strip()
    if not root or not os.path.isfile(os.path.join(root, "package.json")):
        return []
    entries = git("status", "--porcelain", "-z", "--untracked-files=all").split("\0")
    scripts = scripts_for([e[3:] if e[2:3] == " " else e for e in entries if e])
    if scripts and not os.path.isdir(os.path.join(root, "node_modules")):
        return [f"node_modules is missing in {root}, so nothing can be checked. Run: npm ci"]
    running = [
        (s, subprocess.Popen(["npm", "run", "--silent", s], cwd=root, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True))
        for s in scripts
    ]
    failures = []
    for script, process in running:
        output = process.communicate()[0]
        if process.returncode:
            failures.append(f"npm run {script} failed in {root}:\n" + "\n".join(output.splitlines()[-40:]))
    return failures


def main():
    data = json.load(sys.stdin)
    command = data.get("tool_input", {}).get("command") or ""
    if not COMMIT.search(command.replace("\\\n", " ")):
        return
    try:
        failures = [f for d in commit_dirs(command, data.get("cwd") or os.getcwd()) for f in check(d)]
    except (Unreadable, ValueError) as reason:
        failures = [f"Cannot tell which checkout this commit is for ({reason}). Commit with: git -C <full path> commit ..."]
    if failures:
        print("\n".join([*failures, "Commit blocked."]), file=sys.stderr)
        sys.exit(2)


if __name__ == "__main__":
    main()
