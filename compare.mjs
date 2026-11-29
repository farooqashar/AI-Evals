import { readFile } from 'node:fs/promises';

const [oldFile,newFile] = process.argv.slice(2);
if (!oldFile || !newFile) {
  console.error('Usage: node compare.mjs <old-report.json> <new-report.json>');
  process.exit(2);
}
async function loadReport(path) {
  let run;
  try { run = JSON.parse(await readFile(path,'utf8')); }
  catch (error) {
    console.error(error.code === 'ENOENT' ? 'Report not found: ' + path + ' (use ls -lt results/ to find filenames)' : 'Cannot read or parse report: ' + path);
    process.exit(2);
  }
  if (!Array.isArray(run?.results) || !run.results.length || !run.results.every(r=>typeof r.id === 'string' && ['PASS','FAIL','ERROR'].includes(r.status)) ||
      ![run.passed,run.failed,run.errors].every(Number.isInteger) || run.passed !== run.results.filter(r=>r.status==='PASS').length ||
      run.failed !== run.results.filter(r=>r.status==='FAIL').length || run.errors !== run.results.filter(r=>r.status==='ERROR').length ||
      new Set(run.results.map(r=>r.id)).size !== run.results.length) {
    console.error('Invalid report: ' + path);
    process.exit(2);
  }
  return run;
}
const [oldRun,newRun] = await Promise.all([oldFile,newFile].map(loadReport));
const fields = ['graderVersion','datasetHash','groundTruthHash','judgeModel','adapterHash','botTarget'];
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
