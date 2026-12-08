---
name: update-graphify
description: Refresh the Qabza knowledge graph in docs/graphify (code-only `graphify update`, no LLM, no tokens) and commit it on its own. Use only when the user asks or types /update-graphify; Claude suggests it from time to time (the SessionStart nudge, or before a PR after big code changes) but never runs it unasked.
---

# /update-graphify (Qabza)

Refresh the code part of the graph in `docs/graphify/`. This is not a full `/graphify` rebuild (that costs a lot of
tokens and runs only when the user asks for it by name).

## Steps

1. Switch to the one dedicated `graphify` branch and merge the latest `main` into it (`git fetch`, `git switch
   graphify`, `git merge origin/main`), so the graph matches today's code. Every graphify change (graph, repair
   script, this skill) is committed there: never on `main`, a step branch or a new branch. If uncommitted work blocks
   the switch, ask first. Don't delete the branch when its PR is merged.
2. Run the update from the repo root (it takes up to ~3 minutes):
   ```bash
   GRAPHIFY_OUT=docs/graphify graphify update . --force
   ```
   `--force` saves the graph even when it shrinks (code was deleted).
3. Always follow it with the repair script (no LLM), which restores markdown heading nodes and removes the
   placeholder nodes left by `@qabza/shared` imports:
   ```bash
   python scripts/graphify_fix.py
   ```
   It exits non-zero if a shared symbol can't be matched to its definition: tell the user which.
4. Run `git status --short docs/graphify`. If nothing changed, say the graph is already current and stop.
5. Commit only `docs/graphify/` as its own commit (`chore: refresh knowledge graph`, ending with the Co-Authored-By
   line). Never mix it into a feature commit or stage other files with it.
6. Tell the user what changed (the node and edge counts the repair script printed), and whether the
   branch still needs a push or PR.

## When to suggest it

- The SessionStart hook (`.claude/hooks/graphify-nudge.js`) adds a note once the graph is 10 or more commits behind.
  Pass that on to the user once, at a natural point.
- Before opening a PR for a step that added, moved or removed code files.
- Not after every turn, and not for doc-only or data-only changes.
