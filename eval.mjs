import { mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { runCase, GRADER_VERSION } from './runner.mjs';
import { loadSuite } from './suite.mjs';

const {cases,groundTruth,dataset,truthText,adapter,endpoint} = await loadSuite();
const key = process.env.ANTHROPIC_API_KEY;
const model = process.env.JUDGE_MODEL || 'claude-haiku-5-5';

const args = process.argv.slice(2);
const debug = args.includes('--debug');
const ids = args.filter(arg => arg !== '--debug');
const secondModel = process.env.SECOND_JUDGE_MODEL || undefined;
if (ids.includes('--help')) {
  console.log('Usage: node eval.mjs [--debug] [case-id ...]\nCases: ' + cases.map(t => t.id).join(', '));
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
try {
  const url=new URL(endpoint);
  if (!['http:','https:'].includes(url.protocol) || url.username || url.password) throw new Error();
} catch { console.error('Set BOT_URL to a valid HTTP(S) endpoint without embedded credentials.'); process.exit(2); }
const selected = ids.length ? cases.filter(t => ids.includes(t.id)) : cases;
if (debug) console.warn('Debug mode: failed factual answers may contain personal information. Do not share terminal output without reviewing it.');
const startedAt = new Date().toISOString();
const results = [];
console.log('Running ' + selected.length + ' cases with judge ' + model);
for (const test of selected) {
  const {debug: details, ...result} = await runCase(test, {endpoint,key,model,secondModel,debug,groundTruth,adapter});
  results.push(result);
  console.log(result.status + ' ' + result.id + (result.botMs === null ? '' : ' (' + result.botMs + ' ms bot)') +
    (result.status === 'PASS' ? '' : ': ' + result.reason.replaceAll('_',' ')));
  if (details && result.status !== 'PASS') {
    console.log('  Answer: ' + JSON.stringify(details.answer));
    console.log('  Explanation: ' + JSON.stringify(details.explanation));
  }
  if (result.secondary) console.log('  Second judge: ' + result.secondary.status + ' (' + result.secondary.reason + ')');
}
const passed = results.filter(r => r.status === 'PASS').length;
const failed = results.filter(r => r.status === 'FAIL').length;
const errors = results.filter(r => r.status === 'ERROR').length;
console.log('\n' + passed + '/' + results.length + ' passed; ' + failed + ' failed; ' + errors + ' errors');
const dir = new URL('./results/', import.meta.url);
const name = startedAt.replaceAll(':','-') + '.json';
await mkdir(dir, {recursive:true});
await writeFile(new URL(name,dir), JSON.stringify({
  startedAt, graderVersion:GRADER_VERSION, judgeModel:model, secondJudgeModel:secondModel ?? null,
  botHost:new URL(endpoint).host, botTarget:new URL(endpoint).origin + new URL(endpoint).pathname,
  datasetHash:createHash('sha256').update(dataset).digest('hex'),
  groundTruthHash:createHash('sha256').update(truthText).digest('hex'),
  adapterHash:createHash('sha256').update(JSON.stringify(adapter)).digest('hex'),
  passed,failed,errors,results
},null,2)+'\n');
console.log('Saved results/' + name);
process.exitCode = errors ? 2 : failed ? 1 : 0;
