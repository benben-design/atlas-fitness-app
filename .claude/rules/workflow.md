# Workflow

## Session Start

At the very beginning of every conversation, before doing anything else, ask:

> "Do you want to create a new branch for this session?"

- If **yes** → ask what name to give it, then run `git checkout -b <name>` and confirm the switch before proceeding.
- If **no** → continue on the current branch.

## Current Branch

Active branch: `12-05-26_fixxing-bugs-2`

Do not skip this step, even for small tasks or quick questions.

## Git — Commit & Push

**Never commit or push without explicit user instruction.**

- Do not run `git commit`, `git push`, or `git merge` unless the user explicitly asks (e.g. "commit", "push", "merge to main").
- Making changes and having them ready locally is fine — just don't ship them until told to.

## Shorthand Commands

| Symbol | Meaning |
|--------|---------|
| `cp`   | Commit everything on the current branch + push to remote |
| `cpm`  | Commit + push to current branch + merge to main |

When the user types either shorthand, execute the corresponding git operations without asking for further confirmation.
