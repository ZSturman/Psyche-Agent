// Lets Node run the app's own TypeScript modules: resolves "@/x" and missing extensions.
import { registerHooks } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { transformSync } from 'esbuild';

const src = resolve(import.meta.dirname, '../src');

registerHooks({
  resolve(specifier, context, next) {
    let base;
    if (specifier.startsWith('@/')) base = resolve(src, specifier.slice(2));
    else if (specifier.startsWith('.') && context.parentURL?.startsWith('file:')) {
      base = fileURLToPath(new URL(specifier, context.parentURL));
    }
    if (base) {
      for (const candidate of [base, `${base}.ts`, `${base}/index.ts`]) {
        if (existsSync(candidate) && /\.[a-z]+$/.test(candidate)) return next(pathToFileURL(candidate).href, context);
      }
    }
    return next(specifier, context);
  },
  // Node's own type stripping keeps imports that turn out to be types only.
  load(url, context, next) {
    if (!url.startsWith('file:') || !url.endsWith('.ts')) return next(url, context);
    const source = readFileSync(fileURLToPath(url), 'utf8');
    return { format: 'module', shortCircuit: true, source: transformSync(source, { loader: 'ts', format: 'esm', target: 'node22' }).code };
  },
});
