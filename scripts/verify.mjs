#!/usr/bin/env node
/**
 * Runs every automated check and says plainly what happened.
 *
 *   npm run verify              lint, types, unit tests, build, browser tests
 *   npm run verify -- last      did the last full run pass, for exactly this commit?
 *   npm run verify -- github    did GitHub's checks pass, for exactly this commit?
 *   npm run verify -- copies    which commit does each running copy serve?
 *
 * Each step's own exit code is read, never that of a pipe, and the browser tests must also
 * report how many of them ran. Exit code 0 means everything asked for was done and passed.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

process.chdir(join(import.meta.dirname, '..'));
const OUT = 'build/verify';
const LAST = `${OUT}/summary.json`;
const [command = 'all', ...rest] = process.argv.slice(2);
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const commit = git('rev-parse', 'HEAD');
const edited = () => git('status', '--porcelain', '--', 'src', 'tests', 'public', 'package.json', 'package-lock.json', 'next.config.ts', 'playwright.config.ts') !== '';
const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const fail = (text) => {
  console.error(`NOT VERIFIED: ${text}`);
  process.exit(1);
};

function all() {
  mkdirSync(OUT, { recursive: true });
  for (const file of [LAST, `${OUT}/browser.json`, `${OUT}/unit.json`]) rmSync(file, { force: true });
  const summary = { commit, edited: edited(), started: new Date().toISOString(), status: 'unfinished', steps: {} };
  const save = () => writeFileSync(LAST, `${JSON.stringify(summary, null, 2)}\n`);
  save();
  const steps = [
    ['lint', 'npx', ['eslint', '.']],
    ['types', 'npx', ['tsc', '--noEmit']],
    ['unit', 'npx', ['vitest', 'run', '--reporter=default', '--reporter=json', `--outputFile.json=${OUT}/unit.json`]],
    ['build', 'npx', ['next', 'build']],
    ['browsers', 'npx', ['playwright', 'test']],
  ];
  for (const [name, program, args] of steps) {
    const log = openSync(`${OUT}/${name}.log`, 'w');
    const { status, signal } = spawnSync(program, args, { stdio: ['ignore', log, log], env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' } });
    const step = { exit: status ?? signal };
    let passed = status === 0;
    try {
      if (name === 'unit') {
        const unit = read(`${OUT}/unit.json`);
        Object.assign(step, { found: unit.numTotalTests, passed: unit.numPassedTests, failed: unit.numFailedTests, skipped: unit.numPendingTests + unit.numTodoTests });
        passed &&= unit.success && step.found > 0 && step.passed === step.found;
      }
      if (name === 'browsers') {
        const { status: outcome, found, passed: ok, flaky, failed, skipped, notRun, commit: tested, build, projects } = read(`${OUT}/browser.json`);
        Object.assign(step, { found, passed: ok, flaky, failed, skipped, notRun, build, projects });
        passed &&= outcome === 'passed' && tested === commit;
      }
    } catch {
      passed = false;
      step.note = 'left no count';
    }
    step.ok = passed;
    summary.steps[name] = step;
    save();
    const counts = step.found === undefined ? '' : `: ${step.passed} of ${step.found} passed${step.skipped ? `, ${step.skipped} skipped for a known reason` : ''}${step.flaky ? `, ${step.flaky} passed only on a second try` : ''}`;
    console.log(`${passed ? 'pass' : 'FAIL'}  ${name}${counts}${passed ? '' : `  (exit ${step.exit}, see ${OUT}/${name}.log)`}`);
    if (!passed) break;
  }
  summary.status = steps.every(([name]) => summary.steps[name]?.ok) ? 'passed' : 'failed';
  summary.finished = new Date().toISOString();
  save();
  if (summary.status !== 'passed') fail('a step failed, and later ones were not run');
  console.log(`VERIFIED: ${commit.slice(0, 12)}${summary.edited ? ' with changes that are not committed' : ''}`);
}

function last() {
  let summary;
  try {
    summary = read(LAST);
  } catch {
    fail('there is no finished run. Use: npm run verify');
  }
  if (summary.status !== 'passed') fail(`the last run ${summary.status}`);
  if (summary.commit !== commit) fail(`the last run tested ${summary.commit.slice(0, 12)}, and this is ${commit.slice(0, 12)}`);
  if (summary.edited || edited()) fail('there are, or were, changes that are not committed');
  console.log(`VERIFIED: ${commit.slice(0, 12)}, finished ${summary.finished}`);
}

/** Finds the run by commit, never "the newest one", which may belong to an earlier push. */
async function github() {
  for (let tries = 0; tries < 60; tries++) {
    const runs = JSON.parse(execFileSync('gh', ['run', 'list', '--workflow', 'ci.yml', '--commit', commit, '--json', 'databaseId,status,conclusion,url,event'], { encoding: 'utf8' }));
    const run = runs[0];
    if (run?.status === 'completed') {
      const { jobs } = JSON.parse(execFileSync('gh', ['run', 'view', String(run.databaseId), '--json', 'jobs'], { encoding: 'utf8' }));
      for (const job of jobs) console.log(`${job.conclusion === 'success' ? 'pass' : 'FAIL'}  ${job.name}`);
      if (run.conclusion !== 'success' || !jobs.length || jobs.some((job) => job.conclusion !== 'success')) fail(run.url);
      return console.log(`VERIFIED: ${commit.slice(0, 12)} ${run.url}`);
    }
    if (!run && tries === 6) fail(`GitHub has no run for ${commit.slice(0, 12)}. Was it pushed?`);
    await new Promise((resolve) => setTimeout(resolve, 15_000));
  }
  fail('GitHub had not finished after 15 minutes');
}

async function copies() {
  const code = git('rev-parse', '--short=12', git('log', '-1', '--format=%H', '--', 'src', 'public', 'package.json', 'package-lock.json', 'next.config.ts'));
  let same = true;
  for (const url of rest.length ? rest : ['http://127.0.0.1:4300']) {
    let build;
    try {
      build = (await (await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(10_000) })).text()).match(/\\"b\\":\\"([^"\\]+)\\"/)?.[1];
    } catch {
      // Reported below.
    }
    // A build of a later commit that changed only documents is the same app.
    const clean = build && !build.includes('edited');
    let ok = false;
    try {
      ok = Boolean(clean) && git('diff', '--name-only', build, 'HEAD', '--', 'src', 'public', 'package.json', 'package-lock.json', 'next.config.ts') === '';
    } catch {
      // Not a commit of this repository.
    }
    same &&= ok;
    console.log(`${ok ? 'same' : 'DIFFERENT'}  ${url}  ${build ?? 'no build id found'}`);
  }
  if (!same) fail(`not every copy runs the code of ${code}`);
}

await ({ all, last, github, copies }[command] ?? (() => fail(`unknown command ${command}`)))();
