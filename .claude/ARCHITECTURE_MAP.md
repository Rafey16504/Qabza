# Architecture Map

Update this whenever folders or key files are added, moved, or removed.

---

## Current Structure

```
Qabza/
├── .claude/                 # Claude docs, hooks, settings
│   ├── hooks/
│   │   ├── graphify-nudge.js # SessionStart: suggests /update-graphify once the graph is 10+ commits behind
│   │   └── package.json     # "type": "commonjs" so hooks can use require() under an ESM root
│   ├── skills/              # combined skills route to guides/<original-skill>/GUIDE.md
│   │   ├── ios-sync/        # /ios-sync only: iOS parity + Apple rules check, then iPhone install steps (xtool); reference/
│   │   ├── ios-install/     # /ios-install only: iPhone install steps; uses ios-sync/reference/
│   │   ├── animation/       # Build/fix/audit/review motion, web + Expo (7 guides)
│   │   ├── ui-design/       # Visual direction, styles, redesign, design-md refs (9 guides)
│   │   ├── ui-polish/       # Craft details, Apple-style feel, worst-case stress test (3 guides)
│   │   ├── pick-library/    # Library picker + Sonner toasts (2 guides)
│   │   ├── self-review/     # /self-review: local gates + Qabza checklist before a push/PR; updates itself
│   │   ├── update-graphify/ # /update-graphify: code-only graph refresh in docs/graphify, its own commit
│   │   └── prototype/ mobile-web/ write-swift/ full-output/
│   ├── settings.json        # Hook registration + GRAPHIFY_OUT env
│   ├── skill-guide.md       # Which skill to use at which project phase
│   └── WORK_LOG.md          # Completed work, newest first (for the owner)
├── docs/
│   ├── game-design.md       # Plan of record: capture mechanics, ownership, PostGIS, privacy, open questions
│   └── build-plan.md        # Step-by-step build prompts (one chat per step) + Progress handoffs
├── CLAUDE.md                # Project overview + rules
└── README.md
```

## Planned structure (not created yet; confirm when scaffolding)

```
apps/mobile/       # Expo app (Expo Router): src/app (thin routes), src/features/<feature>, src/components/ui, src/lib
                   #   features: auth, activity (recording + background location), map (territory layer), profile
apps/server/       # Hono API, only if capture processing outgrows Postgres functions
packages/shared/   # Zod schemas and types shared by app and server (trail upload, territory shapes)
supabase/          # migrations (PostGIS), tests/database (pgTAP), config
.github/workflows/ # ios-unsigned.yml (unsigned iOS build for xtool)
```

---

**Last Updated**: 2026-11-30
