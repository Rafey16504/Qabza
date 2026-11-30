#!/usr/bin/env node
// graphify-nudge.js
// EVENT: SessionStart
// Never rebuilds the graph. When docs/graphify is well behind main, it tells Claude (stdout becomes session context)
// to suggest /update-graphify once, so the refresh happens from time to time instead of after every turn.
// Always exits 0.

const { spawnSync } = require('child_process');

const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const COMMITS_BEHIND = 10;

function git(args) {
  const res = spawnSync('git', args, { cwd: root, encoding: 'utf8', windowsHide: true });
  return res.status === 0 ? res.stdout.trim() : '';
}

try {
  const lastGraphCommit = git(['log', '-1', '--format=%H', '--', 'docs/graphify']);
  if (lastGraphCommit) {
    const behind = Number(git(['rev-list', '--count', `${lastGraphCommit}..HEAD`]));
    if (behind >= COMMITS_BEHIND) {
      process.stdout.write(
        `The knowledge graph (docs/graphify) was last refreshed ${behind} commits ago. ` +
          'Suggest /update-graphify to the user once in this session, at a natural point (e.g. before a PR). ' +
          "Don't run it unless they say so.\n",
      );
    }
  }
} catch {
  // Never fail a session over a reminder.
}
process.exit(0);
