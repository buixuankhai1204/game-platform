#!/usr/bin/env bash
set -euo pipefail

label() {
  gh label create "$1" --color "$2" --description "$3" --force >/dev/null
  echo "label ready: $1"
}

label "status: needs-triage" "fbca04" "New issue, not triaged yet"
label "status: needs-info" "d876e3" "Waiting for the reporter to answer the triage questions"
label "status: ready-for-agent" "0e8a16" "Specified and low enough risk for /issue or /issues"
label "status: ready-for-human" "1d76db" "Specified, but a person decides when and how to fix it"
label "status: in-progress" "c5def5" "An agent is working on it"
label "status: in-review" "bfdadc" "A pull request is open for it"
label "needs-human" "b60205" "An agent stopped and needs a decision"
label "risk: low" "c2e0c6" "Merges on green when every check and review passes"
label "risk: medium" "fef2c0" "Needs a person to merge"
label "risk: high" "f9d0c4" "Plan approved in chat first, and a person merges"
label "severity: critical" "b60205" "The game does not start, or an asset we may not ship"
label "severity: high" "d93f0b" "A level cannot be finished"
label "severity: medium" "fbca04" "Wrong, but the player can go on"
label "severity: low" "c5def5" "Cosmetic"
label "area: gameplay" "c5def5" "Rules, scenes, input, physics"
label "area: levels" "c5def5" "Tiled maps"
label "area: assets" "c5def5" "Art, sound and their licenses"
label "area: tooling" "c5def5" "Build, CI, scripts, agent workflow"
label "retro: done" "ededed" "Covered by a /retro"
label "chore" "ededed" "Maintenance with no behaviour change"
label "task" "5319e7" "One task of an epic"
label "epic" "5319e7" "Epic driven by /epic and /epic-run"
label "clones" "5319e7" "A batch of games shortlisted by /clones"
