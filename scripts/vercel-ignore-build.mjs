#!/usr/bin/env node

import { execFileSync } from 'node:child_process';

// Accept an explicit base range via CLI args (used by CI to evaluate a PR's
// own commits). Falls back to the Vercel git integration env vars.
const cliBase = process.argv[2];
const cliHead = process.argv[3];

const previousSha = cliBase || process.env.VERCEL_GIT_PREVIOUS_SHA;
const currentSha = cliHead || process.env.VERCEL_GIT_COMMIT_SHA || 'HEAD';

const isDocsHeader = (header) => /^docs(?:\([a-z0-9-]+\))?!?:\s+\S/.test(header);
const isCiHeader = (header) => /^(?:ci(?:\([a-z0-9-]+\))?|[a-z]+\(ci\))!?\s*:\s+\S/.test(header);

function git(args) {
  return execFileSync('git', args, { encoding: 'utf8' })
    .split('\n')
    .map((item) => item.trim())
    .filter(Boolean);
}

// On a branch's first push there is no previous deployment SHA yet. Fall back to
// the parent of the deployed commit so docs/ci-only changes still skip the build.
const rangeBase = previousSha || (() => {
  try {
    return git(['rev-parse', `${currentSha}^`])[0];
  } catch {
    return '';
  }
})();

if (!rangeBase) {
  process.exit(1);
}

// Commits introduced by this deployment. Merge commits are excluded because
// their headers ("Merge pull request #x") are not Conventional Commits, but
// the commits they bring are listed here.
let commitShas;
try {
  commitShas = git(['log', '--format=%H', '--no-merges', `${rangeBase}..${currentSha}`]);
} catch {
  process.exit(1);
}

if (commitShas.length === 0) {
  process.exit(1);
}

let hasFunctionalCommit = false;
let docsCommitNonDocumental = false;

for (const sha of commitShas) {
  let header;
  let files;
  try {
    header = git(['show', '-s', '--format=%s', sha])[0] || '';
    files = git(['diff-tree', '--no-commit-id', '--name-only', '-r', sha]);
  } catch {
    process.exit(1);
  }

  if (isDocsHeader(header)) {
    const documentationOnly = files.length > 0 && files.every((file) => {
      return file.endsWith('.md') || file.startsWith('docs/');
    });
    if (!documentationOnly) {
      docsCommitNonDocumental = true;
    }
  } else if (!isCiHeader(header)) {
    hasFunctionalCommit = true;
  }
}

// Vercel ignores the build when this command exits with 0.
process.exit(!hasFunctionalCommit && !docsCommitNonDocumental ? 0 : 1);