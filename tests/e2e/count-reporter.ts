import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { FullConfig, FullResult, Reporter, Suite, TestCase } from '@playwright/test/reporter';

/** The only reasons for which a test may be skipped. A new one must be added here on purpose. */
const EXPECTED_SKIPS = [
  'These set their own screen size.',
  'Safari skips buttons with Tab unless a system setting is on.',
  'Visual regression runs on Linux only.',
];
const FILE = 'build/verify/browser.json';
const commit = () => execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();

/**
 * Counts what really ran. The list on screen can be cut off, and a pipe can hide the exit code,
 * so the outcome also goes to a file, which starts as "unfinished" and names the commit and build.
 */
export default class CountReporter implements Reporter {
  private tests: TestCase[] = [];
  private started = new Date().toISOString();
  private errors: string[] = [];

  onBegin(_config: FullConfig, suite: Suite) {
    this.tests = suite.allTests();
    this.write({ status: 'unfinished', found: this.tests.length });
  }

  onError(error: { message?: string }) {
    this.errors.push(error.message ?? 'unknown');
  }

  async onEnd(result: FullResult) {
    const projects: Record<string, Record<string, number>> = {};
    const problems = [...this.errors];
    for (const test of this.tests) {
      const ran = test.results.some((r) => r.status !== 'skipped');
      const reasons = [...test.annotations, ...test.results.flatMap((r) => r.annotations)].filter((a) => a.type === 'skip').map((a) => a.description ?? '');
      const allowed = !ran && reasons.some((reason) => EXPECTED_SKIPS.includes(reason));
      const outcome = ran ? (test.outcome() === 'expected' ? 'passed' : test.outcome() === 'flaky' ? 'flaky' : 'failed') : allowed ? 'skipped' : 'notRun';
      const project = test.parent.project()?.name ?? 'unknown';
      projects[project] ??= { passed: 0, flaky: 0, failed: 0, skipped: 0, notRun: 0 };
      projects[project][outcome]++;
      if (outcome === 'notRun') problems.push(`did not run: [${project}] ${test.title}`);
    }
    const total = (key: string) => Object.values(projects).reduce((sum, p) => sum + p[key], 0);
    for (const [name, p] of Object.entries(projects)) if (!p.passed) problems.push(`[${name}] no test passed`);
    if (!this.tests.length) problems.push('no tests were found');
    const status = result.status === 'passed' && !problems.length && !total('failed') ? 'passed' : 'failed';
    const counts = { passed: total('passed'), flaky: total('flaky'), failed: total('failed'), skipped: total('skipped'), notRun: total('notRun') };
    this.write({ status, found: this.tests.length, ...counts, projects, problems: problems.slice(0, 20) });
    console.log(`\nBROWSER TESTS ${status.toUpperCase()}: ${counts.passed} passed, ${counts.flaky} flaky, ${counts.failed} failed, ${counts.skipped} skipped for a known reason, ${counts.notRun} did not run, of ${this.tests.length}`);
    for (const problem of problems.slice(0, 5)) console.log(`- ${problem.split('\n')[0]}`);
    return { status: status as FullResult['status'] };
  }

  printsToStdio() {
    return false;
  }

  private write(data: object) {
    let build = '';
    try {
      build = readFileSync('.next/BUILD_ID', 'utf8').trim();
    } catch {
      // Said by check-setup.
    }
    mkdirSync('build/verify', { recursive: true });
    writeFileSync(FILE, `${JSON.stringify({ commit: commit(), build, started: this.started, finished: new Date().toISOString(), ...data }, null, 2)}\n`);
  }
}
