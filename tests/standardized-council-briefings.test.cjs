const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const coverage = JSON.parse(read('data/council/briefing-standardization-coverage.json'));
const catalog = {window:{}};
vm.runInNewContext(read('docs/council-meeting-sources.js'),catalog);
const meetings = catalog.window.BI_COUNCIL_MEETING_SOURCES;
test('standardized dates retain their distinct briefing and interactive agenda',()=>{
  assert.equal(coverage.meetings.length,63);
  for (const {date,items} of coverage.meetings) {
    const m = meetings.find(x=>x.date===date);
    assert.ok(m,date);
    assert.equal(m.briefing,'briefings/'+date+'.html');
    assert.ok(items>0,date);
    assert.ok(read('docs/briefings/'+date+'-sources.html').includes('<main'),date);
  }
});
test('briefing structure and item-linked viewer navigation',()=>{
  for (const {date} of coverage.meetings){
    const html=read('docs/briefings/'+date+'.html');
    assert.match(html,/id="meeting-summary"/);
    assert.doesNotMatch(html,/class="[^"]*(?:status-actions|record-actions)"/);
    const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
    assert.equal(ids.length,new Set(ids).size,date);
    const consent=html.match(/<details class="card consent-card"[^>]*>/g)||[];
    assert.ok(consent.length<=1,date);
    assert.ok(consent.every(x=>! /\bopen\b/.test(x)),date);
    for(const link of html.matchAll(/href="([^"]*returnUrl=[^"]+)"/g)){
      const url=new URL(link[1].replace(/&amp;/g,'&'),'https://example.com/briefings/');
      const target=url.searchParams.get('returnUrl');
      assert.ok(target.startsWith('../briefings/'+date+'.html#'),date);
      assert.ok(ids.includes(target.split('#')[1]),date+' '+target);
    }
  }
});
