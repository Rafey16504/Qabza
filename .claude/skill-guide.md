Using the skills by project phase

1. Scaffolding (Expo, Supabase + PostGIS, background location)
No skill applies yet. Describe the task; Claude follows CLAUDE.md, CODING_PRACTICES.md and docs/game-design.md.

2. Visual direction (once, before many screens exist)
- /ui-design: "Pick a visual direction for QABZA, a territory game: bold, competitive, map-first. Write our tokens: colours (incl. player territory colours that work in light and dark over the map), type scale, spacing."
- /prototype: "Give me 3 versions of the live activity screen" when you can't decide between layouts.

3. Building each feature (recording, map territory, contests, profile)
- Build the screen normally.
- /pick-library when you need something specific (maps, charts, lists). Ask it to confirm React Native support; its list is mostly web libraries.
- /animation for motion: territory filling in when a loop closes, capture feedback, sheets. It defaults to the Expo guide.

4. Before calling a screen done
- /ui-polish "stress-test this screen": long player names, 0 territory, huge areas, many overlapping owners, emoji, Urdu text.
- /ui-polish "polish this": spacing, small details, Apple-style feel.

5. Before every push or PR
- /self-review, then /code-review and /security-review (location data, RLS, capture validation).

6. iPhone
- /ios-sync to check iOS parity and Apple's rules (background location is reviewed strictly), /ios-install for install steps.

Occasionally: /animation "audit all motion", /full-output when Claude leaves // ...rest of code placeholders, /simplify after a feature works, /run to see a change in the real app.

Rarely: mobile-web (only for a web version), write-swift (only for native iOS modules, e.g. a Live Activity).
