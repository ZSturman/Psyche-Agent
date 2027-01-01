import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, firefox, webkit, type FullConfig } from '@playwright/test';

const ROOT = process.cwd();
const newest = (path: string): number =>
  statSync(path).isDirectory() ? Math.max(0, ...readdirSync(path).filter((name) => !name.startsWith('.')).map((name) => newest(join(path, name)))) : statSync(path).mtimeMs;

/** Stops before the first test if the result could not be trusted. */
export default async function checkSetup(config: FullConfig) {
  const problems: string[] = [];

  const chosen = process.argv.flatMap((arg, i, all) => (arg.startsWith('--project=') ? [arg.slice(10)] : all[i - 1] === '--project' ? [arg] : []));
  const engines = { chromium, firefox, webkit };
  for (const project of config.projects.filter((p) => !chosen.length || chosen.includes(p.name))) {
    const name = (project.use.browserName ?? project.use.defaultBrowserType ?? 'chromium') as keyof typeof engines;
    const path = project.use.launchOptions?.executablePath ?? engines[name].executablePath();
    if (!existsSync(path)) problems.push(`${project.name}: the browser is missing. Run: npx playwright install ${name}`);
  }

  const buildFile = join(ROOT, '.next/BUILD_ID');
  if (!existsSync(buildFile)) problems.push('There is no build. Run: npm run build');
  else {
    // On GitHub the build is downloaded, so file times there say nothing.
    if (!process.env.CI && Math.max(newest(join(ROOT, 'src')), statSync(join(ROOT, 'next.config.ts')).mtimeMs) > statSync(buildFile).mtimeMs) problems.push('The build is older than the code. Run: npm run build');
    const build = readFileSync(buildFile, 'utf8').trim();
    const page = await (await fetch(config.projects[0].use.baseURL!)).text();
    if (!page.includes(build)) problems.push(`The server at ${config.projects[0].use.baseURL} is not running this build (${build}). Stop it and try again.`);
  }
  if (problems.length) throw new Error(`The tests did not start.\n- ${[...new Set(problems)].join('\n- ')}`);
}
