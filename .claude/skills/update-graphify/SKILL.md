---
name: update-graphify
description: Refresh the Qabza knowledge graph in docs/graphify (code-only `graphify update`, no LLM, no tokens) and commit it on its own. Use only when the user asks or types /update-graphify; Claude suggests it from time to time (the SessionStart nudge, or before a PR after big code changes) but never runs it unasked.
---

# /update-graphify (Qabza)

Refresh the code part of the graph in `docs/graphify/`. This is not a full `/graphify` rebuild (that costs a lot of
tokens and runs only when the user asks for it by name).

## Steps

1. Check the branch with `git status --short`. Never commit the graph on `main`: if you're on `main`, ask whether to
   refresh on the current step's branch or on a new `chore/graphify-refresh` branch from the latest `main`.
2. Run the update from the repo root (it takes up to ~3 minutes):
   ```bash
   GRAPHIFY_OUT=docs/graphify graphify update . --force
   ```
   `--force` saves the graph even when it shrinks (code was deleted).
3. Run `git status --short docs/graphify`. If nothing changed, say the graph is already current and stop.
4. Commit only `docs/graphify/` as its own commit (`chore: refresh knowledge graph`, ending with the Co-Authored-By
   line). Never mix it into a feature commit or stage other files with it.
5. Tell the user what changed (the node and edge counts from `docs/graphify/GRAPH_REPORT.md`), and whether the
   branch still needs a push or PR.

## When to suggest it

- The SessionStart hook (`.claude/hooks/graphify-nudge.js`) adds a note once the graph is 10 or more commits behind.
  Pass that on to the user once, at a natural point.
- Before opening a PR for a step that added, moved or removed code files.
- Not after every turn, and not for doc-only or data-only changes.
