# Archived Urdu strings

The owner decided (2026-12-10) that Qabza ships in English only, with no Urdu upkeep. `ur.ts` is the last Urdu
translation (as of step 56), kept here and left out of the typecheck, lint and tests. New English strings are not
added to it.

To revive Urdu: move `ur.ts` back to `src/i18n/strings/`, fill the keys added since (the typecheck lists them), set
`stringsFor.ur = ur` and add `'ur'` to `offeredLanguages` in `src/i18n/language.ts`, and restore the Urdu tests from
git history.
