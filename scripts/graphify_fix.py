"""Repair the knowledge graph after a graphify run. No LLM, safe to run repeatedly.

1. Adds one node per markdown heading in the project docs (a full run that sends
   docs to subagents skips graphify's heading parser).
2. Removes the placeholder nodes that imports from @qabza/shared leave under
   packages/shared/src/index.ts, moving each edge to the node that defines the
   symbol (or dropping it when that edge already exists).

Usage (repo root): python scripts/graphify_fix.py [--graph docs/graphify/graph.json] [--check]
--check writes nothing and exits 1 if the graph needs the fix.
"""

import argparse
import collections
import json
import re
import subprocess
import sys
from pathlib import Path

ORIGIN = "graphify_fix"
STUB_PREFIX = "packages_shared_src_index_"
SHARED_SRC = "packages/shared/src/"


def slug(text):
    return re.sub(r"[\W_]+", "_", text).strip("_").lower()


def project_docs():
    out = subprocess.run(
        ["git", "ls-files", "-co", "--exclude-standard", "*.md"],
        capture_output=True, text=True, encoding="utf-8", check=True,
    ).stdout.splitlines()
    skip = (".claude/skills/", "docs/graphify/")
    return sorted(p for p in out if not p.startswith(skip) and Path(p).is_file())


def headings(path):
    """Yield (level, title, line number), ignoring fenced code blocks."""
    fenced = False
    raw = Path(path).read_bytes()
    encoding = "utf-16" if raw.startswith((b"\xff\xfe", b"\xfe\xff")) else "utf-8-sig"
    for number, line in enumerate(raw.decode(encoding).splitlines(), 1):
        if line.lstrip().startswith(("```", "~~~")):
            fenced = not fenced
        match = None if fenced else re.match(r"(#{1,6})\s+(.+?)[\s#]*$", line)
        if match:
            yield len(match[1]), match[2], number


def sync_headings(graph):
    """Rebuild this script's heading nodes, so renamed or deleted headings drop out."""
    old = {n["id"] for n in graph["nodes"] if n.get("_origin") == ORIGIN}
    graph["nodes"] = [n for n in graph["nodes"] if n.get("_origin") != ORIGIN]
    graph["links"] = [e for e in graph["links"] if e.get("_origin") != ORIGIN]
    nodes, links = graph["nodes"], graph["links"]
    ids = {n["id"] for n in nodes}
    linked = {frozenset((e["source"], e["target"])) for e in links}
    by_file = collections.defaultdict(collections.Counter)
    names = {}
    for n in nodes:
        if "community" in n:
            names[n["community"]] = n.get("community_name")
            by_file[n.get("source_file")][n["community"]] += 1
    next_community = max(names, default=-1) + 1
    new = set()

    for doc in project_docs():
        found = list(headings(doc))
        if not found:
            continue
        if by_file[doc]:
            community = by_file[doc].most_common(1)[0][0]
        else:
            community, next_community = next_community, next_community + 1
            names[community] = doc

        def node(nid, label, line, kind):
            if nid in ids:
                return
            ids.add(nid)
            new.add(nid)
            nodes.append({
                "id": nid, "label": label, "norm_label": label.lower(),
                "file_type": "document", "node_kind": kind, "_origin": ORIGIN,
                "source_file": doc, "source_location": f"L{line}",
                "community": community, "community_name": names[community],
            })

        file_id = slug(doc.rsplit(".", 1)[0])
        node(file_id, Path(doc).name, 1, "page")
        stack = []
        for level, title, line in found:
            nid = f"{file_id}_{slug(title)}"
            node(nid, title, line, "heading")
            while stack and stack[-1][0] >= level:
                stack.pop()
            parent = stack[-1][1] if stack else file_id
            stack.append((level, nid))
            pair = frozenset((parent, nid))
            if parent != nid and pair not in linked:
                linked.add(pair)
                links.append({
                    "source": parent, "target": nid, "relation": "contains",
                    "_origin": ORIGIN, "confidence": "EXTRACTED", "confidence_score": 1.0,
                    "source_file": doc, "source_location": f"L{line}", "weight": 1.0,
                })
    stale = old - ids
    graph["links"] = [e for e in links if e["source"] not in stale and e["target"] not in stale]
    return len(new - old), len(stale)


def repoint_shared(graph):
    definitions = collections.defaultdict(list)
    for n in graph["nodes"]:
        source = n.get("source_file") or ""
        if not source.startswith(SHARED_SRC) or ".test." in source:
            continue
        if source.endswith("/index.ts") or n["label"] == Path(source).name:
            continue  # barrel and file nodes: a same-named type must win
        definitions[n["label"].removesuffix("()").lower()].append(n["id"])

    moves, unresolved = {}, []
    for n in graph["nodes"]:
        if n["id"].startswith(STUB_PREFIX) and n.get("type") == "external":
            targets = definitions.get(n["id"][len(STUB_PREFIX):], [])
            if len(targets) == 1:
                moves[n["id"]] = targets[0]
            else:
                unresolved.append(n["id"][len(STUB_PREFIX):])

    kept = [e for e in graph["links"] if e["source"] not in moves and e["target"] not in moves]
    linked = {frozenset((e["source"], e["target"])) for e in kept}
    moved = 0
    for edge in graph["links"]:
        if edge["source"] not in moves and edge["target"] not in moves:
            continue
        edge["source"] = moves.get(edge["source"], edge["source"])
        edge["target"] = moves.get(edge["target"], edge["target"])
        pair = frozenset((edge["source"], edge["target"]))
        if pair not in linked:
            linked.add(pair)
            kept.append(edge)
            moved += 1
    graph["links"] = kept
    graph["nodes"] = [n for n in graph["nodes"] if n["id"] not in moves]
    return len(moves), moved, unresolved


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--graph", default="docs/graphify/graph.json")
    parser.add_argument("--check", action="store_true", help="report only, write nothing")
    args = parser.parse_args()

    path = Path(args.graph)
    graph = json.loads(path.read_text(encoding="utf-8"))
    added, stale = sync_headings(graph)
    stubs, moved, unresolved = repoint_shared(graph)

    verb = "would have" if args.check else "has"
    print(f"headings added: {added}, removed: {stale}; shared placeholders removed: {stubs}; edges moved: {moved}")
    print(f"graph {verb}: {len(graph['nodes'])} nodes, {len(graph['links'])} edges")
    if unresolved:
        print(f"unresolved shared symbols: {', '.join(sorted(unresolved))}")
    if args.check:
        return 1 if added or stale or stubs else 0
    if added or stale or stubs:
        path.write_text(json.dumps(graph, indent=2), encoding="utf-8")
    return 1 if unresolved else 0


if __name__ == "__main__":
    sys.exit(main())
