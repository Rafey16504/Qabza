# QABZA decisions

Big owner decisions that change direction, scope or the order of work, newest first. One entry each: the date, what
was decided, why (— when not given), and where the details live. Gameplay rules stay in `docs/game-design.md` and step
details in `docs/build-plan-2.md`; this file points to them instead of repeating them. A decision that changes the plan
gets an entry here in the same PR that changes the plan.

| Date | Decision | Why | Details |
|---|---|---|---|
| 2026-12-13 | Phase C starts before the owner's Phase B phone checks are in; results come later | — | build-plan-2 "Order" |
| 2026-12-13 | Offline (step 36): bigger Mapbox tile cache (no downloads), only the player's own data kept on the phone, expo-network for reconnects (0.10.0) | — | build-plan-2 step 36 |
| 2026-12-12 | Numbered 0.x until launch; launch is 1.0.0 (1.9.1 became 0.9.1) | The app isn't launched yet | build-plan-2 Phase B device check (B9); FEATURE_RULES "Version numbers" |
| 2026-12-12 | "What's new": one entry per version, updates fold into it; no dot or pop-up after an update | — | build-plan-2 Phase B device check (B9) |
| 2026-12-11 | Exact territory shapes replace 10 m squares only **after launch**, as a big update (step 58); squares stay until then | — | build-plan-2 "After launch"; game-design §7.3 |
| 2026-12-11 | Quiet hours off by default; players turn them on in Account → Notifications | — | build-plan-2 Phase B device check |
| 2026-12-11 | iPhone builds on EAS (`ios-unsigned` profile); the GitHub workflow is only the fallback | GitHub macOS minutes ran out | build-plan-2 step 57 |
| 2026-12-10 | English only; Urdu archived in `apps/mobile/archive/urdu`, never edited | — | CODING_PRACTICES (strings) |
| 2026-12-10 | Phase by phase: finish a phase and its device check before any later step | — | build-plan-2 "Order" |
| 2026-12-02 | Pro tier (step 30) and store release (step 31) on hold | — | build-plan-2 "Deferred" |

---

**Last Updated**: 2026-12-13
