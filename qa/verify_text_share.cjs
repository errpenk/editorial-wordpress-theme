const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('theme/assets/js/reader-share.js','utf8');
const fixture = {href: 'https://example.test/reader/#event-test'};
const system = [], sheets = [];
const context = {location:fixture, navigator:{}, openSheet:(...args)=>sheets.push(args)};
vm.createContext(context);
vm.runInContext(source.slice(source.indexOf('  async function share('), source.indexOf('  const bars =')), context);

(async () => {
  const title='Fixture', quote='Selected paragraph';
  await context.share(title, quote);
  assert.deepEqual(sheets.pop(),[title,quote,fixture.href],'Selected text remains available without native sharing');
  context.navigator.share = payload => system.push({...payload});
  fixture.href='https://example.test/en/story/#reader-another';
  await context.share(title,quote);
  assert.deepEqual(system.pop(),{title,text:quote,url:fixture.href},'Use the current story and exact excerpt');
  context.navigator.share = async () => { throw {name:'AbortError'}; };
  await context.share(title, quote);
  assert.equal(sheets.length,0,'Respect native cancellation');
  context.navigator.share = async () => { throw {name:'NotAllowedError'}; };
  await context.share(title, quote);
  assert.deepEqual(sheets.pop(),[title,quote,fixture.href],'Allow manual copying when system sharing is blocked');
  console.log('PASS page and selection sharing, current story, in-app fallback and cancellation.');
})().catch(err=>{console.error(err);process.exitCode=1;});
