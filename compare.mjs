import { readFile } from 'node:fs/promises';

const [oldFile,newFile] = process.argv.slice(2);
if (!oldFile || !newFile) {
  console.error('Usage: node compare.mjs <old-report.json> <new-report.json>');
  process.exit(2);
}
const [oldRun,newRun] = await Promise.all([oldFile,newFile].map(async path => JSON.parse(await readFile(path,'utf8'))));
const fields = ['graderVersion','datasetHash','judgeModel','botTarget'];
const differences = fields.filter(key => !oldRun[key] || oldRun[key] !== newRun[key]);
const ids = run => run.results.map(r=>r.id).sort().join(',');
if (ids(oldRun) !== ids(newRun)) differences.push('case selection');
if (oldRun.errors || newRun.errors) differences.push('execution errors');
if (differences.length) {
  console.error('Not comparable as a quality regression: ' + differences.join(', '));
  console.error('Run both versions with matching evaluation configuration and zero errors.');
  process.exit(2);
}
console.log('Pass rate: ' + oldRun.passed + '/' + oldRun.results.length + ' -> ' + newRun.passed + '/' + newRun.results.length);
const oldStatuses = new Map(oldRun.results.map(r=>[r.id,r.status]));
for (const r of newRun.results) if (oldStatuses.get(r.id)!==r.status) console.log(r.id + ': ' + oldStatuses.get(r.id) + ' -> ' + r.status);
