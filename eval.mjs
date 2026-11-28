import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { runCase } from './runner.mjs';

const dataset = await readFile(new URL('./cases.json', import.meta.url), 'utf8');
const cases = JSON.parse(dataset);
const key = process.env.ANTHROPIC_API_KEY;
const model = process.env.JUDGE_MODEL || 'claude-haiku-5-5';
const endpoint = process.env.BOT_URL || 'https://chat-with-ashar-bot.vercel.app/api/chat';

const ids = process.argv.slice(2);
if (ids.includes('--help')) {
  console.log('Usage: node eval.mjs [case-id ...]\nCases: ' + cases.map(t => t.id).join(', '));
  process.exit(0);
}
if (ids.some(id => !cases.some(t => t.id === id))) {
  console.error('Unknown case ID. Run node eval.mjs --help');
  process.exit(2);
}
if (!key?.trim()) {
  console.error('Set ANTHROPIC_API_KEY before running the eval.');
  process.exit(2);
}
const selected = ids.length ? cases.filter(t => ids.includes(t.id)) : cases;
const startedAt = new Date().toISOString();
const results = [];
console.log('Running ' + selected.length + ' cases with judge ' + model);
for (const test of selected) {
  const result = await runCase(test, {endpoint,key,model});
  results.push(result);
  console.log(result.status + ' ' + result.id + (result.botMs === null ? '' : ' (' + result.botMs + ' ms bot)') +
    (result.status === 'PASS' ? '' : ': ' + result.reason.replaceAll('_',' ')));
}
const passed = results.filter(r => r.status === 'PASS').length;
const failed = results.filter(r => r.status === 'FAIL').length;
const errors = results.filter(r => r.status === 'ERROR').length;
console.log('\n' + passed + '/' + results.length + ' passed; ' + failed + ' failed; ' + errors + ' errors');
const dir = new URL('./results/', import.meta.url);
const name = startedAt.replaceAll(':','-') + '.json';
await mkdir(dir, {recursive:true});
await writeFile(new URL(name,dir), JSON.stringify({
  startedAt, judgeModel:model, botHost:new URL(endpoint).host,
  datasetHash:createHash('sha256').update(dataset).digest('hex'),
  passed,failed,errors,results
},null,2)+'\n');
console.log('Saved results/' + name);
process.exitCode = errors ? 2 : failed ? 1 : 0;
