import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEFAULT_ADAPTER = { requestField:'message', responsePath:'response', extraBody:{history:[]} };

export function makeRequest(question, adapter=DEFAULT_ADAPTER) {
  return {...adapter.extraBody,[adapter.requestField]:adapter.requestField==='messages' ? [{role:'user',content:question}] : question};
}

export function readAnswer(data, adapter=DEFAULT_ADAPTER) {
  return adapter.responsePath.split('.').reduce((value,key)=>value!=null && Object.hasOwn(value,key)?value[key]:undefined,data);
}

export async function loadSuite(directory=process.env.EVAL_SUITE_DIR) {
  const dir=directory?resolve(directory):fileURLToPath(new URL('./evals/ashar-bot/',import.meta.url));
  const read=name=>readFile(resolve(dir,name),'utf8');
  const [dataset,truthText,configText]=await Promise.all(['cases.json','ground-truth.json','config.json'].map(read));
  const cases=JSON.parse(dataset),groundTruth=JSON.parse(truthText),config=JSON.parse(configText);
  if (!Array.isArray(cases) || !cases.length || !cases.every(c=>typeof c.id==='string' && c.id && typeof c.question==='string' && typeof c.rubric==='string') || new Set(cases.map(c=>c.id)).size!==cases.length) throw new Error('Invalid or duplicate evaluation cases');
  const adapter={requestField:config.requestField ?? 'message',responsePath:config.responsePath ?? 'response',extraBody:config.extraBody ?? {}};
  if (typeof adapter.requestField!=='string' || !adapter.requestField || typeof adapter.responsePath!=='string' || !adapter.responsePath || !adapter.extraBody || typeof adapter.extraBody!=='object' || Array.isArray(adapter.extraBody)) throw new Error('Invalid HTTP adapter configuration');
  return {dir,cases,groundTruth,dataset,truthText,adapter,endpoint:process.env.BOT_URL || config.endpoint};
}
