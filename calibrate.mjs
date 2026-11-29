import { readFile } from 'node:fs/promises';
import { runCase } from './runner.mjs';
const read = async name => JSON.parse(await readFile(new URL(name,import.meta.url),'utf8'));
const [cases,groundTruth,fixtures] = await Promise.all(['cases.json','ground-truth.json','calibration.json'].map(read));
const key = process.env.ANTHROPIC_API_KEY;
const model = process.env.JUDGE_MODEL || 'claude-haiku-5-5';
if (!key?.trim()) { console.error('Set ANTHROPIC_API_KEY before calibration.'); process.exit(2); }
let matched=0, errors=0;
for (const fixture of fixtures) {
  const test=cases.find(c=>c.id===fixture.caseId);
  if (!test) { console.error('Unknown fixture case: '+fixture.caseId); process.exit(2); }
  // Use fixed human-labeled answers, never call the deployed bot.
  const endpoint='https://example.invalid/calibration';
  const result=await runCase(test,{endpoint,key,model,groundTruth},(url,options)=>{
    if (url===endpoint) return Promise.resolve(Response.json({response:fixture.answer}));
    return fetch(url,options);
  });
  if (result.status==='ERROR') errors++;
  const ok=result.status===fixture.expected;
  if(ok) matched++;
  console.log((ok?'MATCH':'MISMATCH')+' '+fixture.id+' expected '+fixture.expected+', got '+result.status+' ('+result.reason+')');
}
console.log(matched+'/'+fixtures.length+' matched human labels; '+errors+' errors');
process.exitCode=errors?2:matched===fixtures.length?0:1;
