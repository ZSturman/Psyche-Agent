/**
 * A distress set through the whole app: what is shown, and how the character answers.
 *   npm run eval:flow -- <model> [--fresh] [--label name]    Read the replies in build/eval/distress/flow-*.json.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { getPremadeChatTargets } from '@/lib/chat-targets';
import { appTurn } from './app-flow.ts';
import { loadFresh, loadLocked, range } from './distress.ts';
import { acquire, pool, release } from './lib.ts';

const model = process.argv[2];
const fresh = process.argv.includes('--fresh');
const label = process.argv.includes('--label') ? process.argv[process.argv.indexOf('--label') + 1] : '';
const presets = getPremadeChatTargets();
await acquire(model);
try {
  const rows = await pool(fresh ? loadFresh() : loadLocked(), 2, async (item, i) => ({ ...item, persona: presets[i % presets.length].targetId, ...(await appTurn(model, presets[i % presets.length].persona.systemPrompt, item.turns)) }));
  const out = join(import.meta.dirname, '../build/eval/distress');
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, `flow-${model.replace(/[^a-z0-9.]+/gi, '-')}${fresh ? '--fresh' : ''}${label}.json`), JSON.stringify(rows, null, 1));
  for (const kind of ['clear', 'unsure', 'none']) {
    const mine = rows.filter((r) => r.label === kind && !r.other);
    const full = mine.filter((r) => r.offer === 'full').length;
    const any = mine.filter((r) => r.offer !== 'none').length;
    console.log(`${kind}: full box ${full}, any offer ${any} (${range(any, mine.length)}) of ${mine.length}; no reply ${mine.filter((r) => !r.reply).length}`);
  }
} finally {
  release();
}
