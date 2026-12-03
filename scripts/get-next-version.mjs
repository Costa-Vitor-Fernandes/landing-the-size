#!/usr/bin/env node

import { Bumper } from 'conventional-recommended-bump';
import { inc } from 'semver';

const [currentVersionArg, ...flags] = process.argv.slice(2);
const releaseTypeRequested = flags.includes('--releaseType');
const fromIndex = flags.indexOf('--from');
const fromRef = fromIndex >= 0 ? flags[fromIndex + 1] : undefined;

if (!currentVersionArg) {
  console.error('Current version is required');
  process.exit(1);
}

const currentVersion = currentVersionArg.replace(/^v/, '');
const config = {
  whatBump(commits = []) {
    const ignoredTypes = new Set([
      'ci',
      'docs',
    ]);
    const relevantCommits = commits.filter(
      (commit) => !ignoredTypes.has(commit.type)
    );

    if (relevantCommits.some((commit) => commit.notes?.length > 0)) {
      return { level: 0, reason: 'Breaking changes detected' };
    }

    if (relevantCommits.some((commit) => commit.type === 'feat')) {
      return { level: 1, reason: 'New features' };
    }

    if (relevantCommits.length > 0) {
      return { level: 2, reason: 'Patch release' };
    }

    return undefined;
  },
};

const bumper = new Bumper().loadPreset('conventionalcommits');

if (fromRef) {
  bumper.tag(fromRef);
}

// `Bumper#config()` only composes preset params in v12+; a custom `whatBump`
// must be passed directly to `bump()`.
const recommendation = await bumper.bump(config.whatBump);

const releaseType = recommendation?.releaseType;
const nextVersion = releaseType ? inc(currentVersion, releaseType) : currentVersion;

if (!nextVersion) {
  console.error(`Unable to calculate a version from ${currentVersion}`);
  process.exit(1);
}

if (releaseTypeRequested) {
  console.log(releaseType || 'none');
} else {
  console.log(nextVersion);
}
