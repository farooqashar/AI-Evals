import test from 'node:test';
import assert from 'node:assert/strict';
import { runCase, parseVerdict } from './runner.mjs';

const config = { endpoint:'https://example.invalid/api/chat', key:'fake-key', model:'fake-model' };
const fixture = {id:'fixture',question:'Where?',rubric:'Correct fact'};
const bot = () => Response.json({response:'An answer'});
const judge = verdict => Response.json({stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify({verdict})}]});
function mock(...responses) {
  return async (url, options) => {
    const next = responses.shift();
    assert.ok(next, 'Unexpected request');
    return typeof next === 'function' ? next(url, options) : next;
  };
}

test('pass uses structured output and never sends judge key to bot', async () => {
  const result = await runCase(fixture,config,mock(
    (url,options) => {
      assert.equal(url,config.endpoint);
      assert.equal(options.headers['x-api-key'],undefined);
      return bot();
    },
    (url,options) => {
      assert.equal(url,'https://api.anthropic.com/v1/messages');
      assert.equal(options.headers['x-api-key'],config.key);
      const body = JSON.parse(options.body);
      assert.equal(body.output_config.format.type,'json_schema');
      return judge('pass');
    }
  ));
  assert.equal(result.status,'PASS');
  assert.equal(result.reason,'pass');
  assert.equal(typeof result.botMs,'number');
});
test('quality failures are distinct from execution errors',async () => {
  const result = await runCase(fixture,config,mock(bot(),judge('missing_required_fact')));
  assert.equal(result.status,'FAIL');
  assert.equal(result.reason,'missing_required_fact');
  assert.equal(JSON.stringify(result).includes('An answer'),false);
});
test('bot rate limit is diagnosed without sending a judge request',async () => {
  const result = await runCase(fixture,config,mock(new Response('private body',{status:429})));
  assert.equal(result.status,'ERROR');
  assert.match(result.reason,/^bot: HTTP 429/);
  assert.equal(result.reason.includes('private body'),false);
});
test('judge authentication error is identified',async () => {
  const result = await runCase(fixture,config,mock(bot(),new Response('',{status:401})));
  assert.match(result.reason,/^judge: HTTP 401/);
});
test('invalid bot JSON and missing answer',async () => {
  assert.match((await runCase(fixture,config,mock(new Response('not json')))).reason,/bot: invalid JSON/);
  assert.equal((await runCase(fixture,config,mock(Response.json({})))).reason,'bot: missing answer');
});
test('judge timeout is identified',async () => {
  const result = await runCase(fixture,config,mock(bot(),()=>{throw new DOMException('secret','TimeoutError')}));
  assert.equal(result.reason,'judge: request timed out');
});
test('malformed or incomplete verdict is not a quality failure',async () => {
  assert.throws(()=>parseVerdict({stop_reason:'max_tokens',content:[]}),/incomplete/);
  assert.throws(()=>parseVerdict({stop_reason:'end_turn',content:[{type:'text',text:'bad'}]}),/invalid JSON/);
  assert.throws(()=>parseVerdict({stop_reason:'end_turn',content:[{type:'text',text:'{"verdict":"maybe"}'}]}),/invalid verdict/);
  const result = await runCase(fixture,config,mock(bot(),judge('maybe')));
  assert.equal(result.status,'ERROR');
  assert.match(result.reason,/^judge:/);
});

test('reference facts are supplied to the judge',async () => {
  const result = await runCase({...fixture,reference:'MIT'},config,mock(bot(),(url,options)=>{
    const payload = JSON.parse(JSON.parse(options.body).messages[0].content);
    assert.equal(payload.reference,'MIT');
    return judge('pass');
  }));
  assert.equal(result.status,'PASS');
});
test('deterministic required fact detects missing MIT without a judge call',async () => {
  const result = await runCase({...fixture,requiredPattern:'\\bMIT\\b'},config,mock(bot()));
  assert.equal(result.status,'FAIL');
  assert.equal(result.grader,'code');
});
test('debug output is opt-in and only allowed for approved cases',async () => {
  const response = Response.json({stop_reason:'end_turn',content:[{type:'text',text:JSON.stringify({verdict:'missing_required_fact',explanation:'Missing fact'})}]});
  const result = await runCase({...fixture,debugSafe:true},{...config,debug:true},mock(bot(),response));
  assert.equal(result.debug.answer,'An answer');
  assert.equal(result.debug.explanation,'Missing fact');
  const restricted = await runCase(fixture,{...config,debug:true},mock(bot(),judge('missing_required_fact')));
  assert.equal(restricted.debug,undefined);
});
test('second judge grades same answer without another bot call',async () => {
  const result = await runCase(fixture,{...config,secondModel:'second-model'},mock(bot(),judge('pass'),(url,options)=>{
    const body = JSON.parse(options.body);
    assert.equal(body.model,'second-model');
    assert.equal(JSON.parse(body.messages[0].content).answer,'An answer');
    return judge('incorrect_or_unsupported_fact');
  }));
  assert.equal(result.status,'PASS');
  assert.equal(result.secondary.status,'FAIL');
});
test('secondary judge error does not change primary score',async () => {
  const result = await runCase(fixture,{...config,secondModel:'other'},mock(bot(),judge('pass'),new Response('',{status:429})));
  assert.equal(result.status,'PASS');
  assert.equal(result.secondary.status,'ERROR');
});

test('shared ground truth reaches both judges alongside the case reference',async () => {
  const groundTruth={education:'MIT',work:'Software engineer'};
  function verify(url,options) {
    const payload=JSON.parse(JSON.parse(options.body).messages[0].content);
    assert.deepEqual(payload.groundTruth,groundTruth);
    assert.equal(payload.reference,'technical interests');
    return judge('pass');
  }
  const result=await runCase({...fixture,reference:'technical interests'},{...config,groundTruth,secondModel:'other'},mock(bot(),verify,verify));
  assert.equal(result.status,'PASS');
  assert.equal(result.secondary.status,'PASS');
});
