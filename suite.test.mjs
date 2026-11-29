import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSuite, makeRequest, readAnswer } from './suite.mjs';
import { runCase } from './runner.mjs';

test('default suite retains original eight cases and request contract',async()=>{
 const suite=await loadSuite('');
 assert.equal(suite.cases.length,8);
 assert.deepEqual(makeRequest('hello',suite.adapter),{history:[],message:'hello'});
 assert.equal(readAnswer({response:'hi'},suite.adapter),'hi');
});
test('custom suite supports messages and nested JSON response',async()=>{
 const suite=await loadSuite('evals/example');
 assert.equal(suite.cases.length,2);
 assert.deepEqual(makeRequest('hello',suite.adapter),{messages:[{role:'user',content:'hello'}]});
 assert.equal(readAnswer({choices:[{message:{content:'hi'}}]},suite.adapter),'hi');
 assert.equal(readAnswer({},suite.adapter),undefined);
 const result=await runCase({id:'test',question:'hello',rubric:'Correct answer'},{endpoint:'https://example.invalid',key:'fake',model:'fake',adapter:suite.adapter},async(url,opts)=>{
  if(url==='https://example.invalid'){
   assert.deepEqual(JSON.parse(opts.body),{messages:[{role:'user',content:'hello'}]});
   assert.equal(opts.headers['x-api-key'],undefined);
   return Response.json({choices:[{message:{content:'hi'}}]});
  }
  assert.equal(JSON.parse(JSON.parse(opts.body).messages[0].content).answer,'hi');
  return Response.json({stop_reason:'end_turn',content:[{type:'text',text:'{"verdict":"pass"}'}]});
 });
 assert.equal(result.status,'PASS');
});
