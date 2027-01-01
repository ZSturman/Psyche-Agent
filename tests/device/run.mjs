#!/usr/bin/env node
/**
 * Runs the touch tests on one device. See README.md.
 *   node tests/device/run.mjs <device id> [test name ...]
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, openSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const [id, ...only] = process.argv.slice(2);
if (!id) throw new Error('Give a device id. List them with: xcrun devicectl list devices');
for (const name of ['CHECK_URL', 'CHECK_FAKE_URL', 'CHECK_INVITE_URL', 'CHECK_INVITE']) if (!process.env[name]) throw new Error(`Set ${name}. See README.md`);
const ROOT = join(import.meta.dirname, '../..');
const here = join(ROOT, 'tests/device');
const result = join(ROOT, `build/Device-${id.slice(0, 8)}.xcresult`);
const run = (program, args, options = {}) => spawnSync(program, args, { cwd: here, encoding: 'utf8', maxBuffer: 1 << 28, ...options });

const made = run('xcodegen', ['--quiet']);
if (made.status !== 0) throw new Error(made.stderr || 'xcodegen failed');
mkdirSync(join(ROOT, 'build'), { recursive: true });
rmSync(result, { recursive: true, force: true });
// Xcode passes on variables that start with TEST_RUNNER_.
const env = { ...process.env, ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith('CHECK_')).map(([k, v]) => [`TEST_RUNNER_${k}`, v])) };
const logFile = join(ROOT, `build/Device-${id.slice(0, 8)}.log`);
const out = openSync(logFile, 'w'); // Written as it goes, so a run that is stopped still leaves its log.
const { status } = run('xcodebuild', [
  'test', '-project', 'DeviceCheck.xcodeproj', '-scheme', 'DeviceCheck', '-destination', `id=${id}`,
  '-derivedDataPath', join(ROOT, 'build/DerivedData-ios'), '-resultBundlePath', result,
  ...(process.env.TEAM_ID ? [`DEVELOPMENT_TEAM=${process.env.TEAM_ID}`] : []),
  ...only.map((name) => `-only-testing:DeviceCheckUITests/DeviceTests/${name}`),
], { env, stdio: ['ignore', out, out] });
const log = readFileSync(logFile, 'utf8');
console.log([...new Set(log.split('\n').filter((l) => /^DEVICE-NOTE|error:|Test Case .*(passed|failed)|Unlock|is locked|not available/i.test(l)).filter((l) => !/DEVICE-NOTE.*(profile|audit): /.test(l)))].join('\n'));
const ran = (log.match(/Test Case .* (passed|failed) \(/g) ?? []).length;
console.log(`exit ${status}, ${ran} tests ran, ${(log.match(/Test Case .* failed \(/g) ?? []).length} failed`);
process.exitCode = status === 0 && ran > 0 ? 0 : 1;
