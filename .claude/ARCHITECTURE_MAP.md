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
├── .github/workflows/ci.yml # PRs + main: npm ci, typecheck, lint, format:check, test
├── docs/
│   ├── game-design.md       # Plan of record: capture mechanics, ownership, PostGIS, privacy, open questions
│   └── build-plan.md        # Step-by-step build prompts (one chat per step) + Progress handoffs
├── packages/
│   └── shared/              # @qabza/shared: Zod schemas + types for app and server (exports TS source)
│       └── src/             #   index.ts (barrel), trailPoint.ts (+ .test.ts): activity type, GPS point
├── package.json             # npm workspaces (apps/*, packages/*), root scripts, Node 26 pin (volta + engines)
├── tsconfig.base.json       # strict compiler options every workspace extends
├── tsconfig.json            # typechecks the root config files only
├── eslint.config.js         # flat config: typescript-eslint strictTypeChecked + prettier
├── prettier.config.js       # .prettierignore skips *.md and .claude/
├── vitest.config.ts         # test.projects: packages/*, apps/* (each has its own vitest.config.ts)
├── .nvmrc / .gitattributes / .editorconfig / .env.example (names only, no values)
├── CLAUDE.md                # Project overview + rules
└── README.md
```

## Planned structure (not created yet; confirm when scaffolding)

```
apps/mobile/       # Expo app (Expo Router): src/app (thin routes), src/features/<feature>, src/components/ui, src/lib
                   #   features: auth, activity (recording + background location), map (territory layer), profile
apps/server/       # Hono API, only if capture processing outgrows Postgres functions
scripts/           # Python (stdlib) scripts for repeated mechanical tasks (CLAUDE.md rule 5), listed in QUICK_START
supabase/          # migrations (PostGIS), tests/database (pgTAP), config
.github/workflows/ # + ios-unsigned.yml (unsigned iOS build for xtool)
```

---

**Last Updated**: 2026-11-30
