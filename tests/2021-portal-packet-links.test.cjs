const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const ctx={window:{}};vm.runInNewContext(fs.readFileSync('docs/council-meeting-sources.js','utf8'),ctx);
const inventory=JSON.parse(fs.readFileSync('data/council/2021-late-portal-inventory.json','utf8'));
test('2021 meeting cards link to the reviewed public portal packets',()=>{
 for(const date of ['2021-09-07','2021-09-21','2021-10-05','2021-11-02','2021-11-16','2021-12-21']){
  const source=ctx.window.BI_COUNCIL_MEETING_SOURCES.find(r=>r.date===date);
  const item=inventory.meetings.find(r=>r.date===date);
  assert.equal(source.packet,item.packet,date);
  assert.match(item.portalViewerCheck,/rendered its dated title page/);
 }
 assert.equal(inventory.meetings.find(r=>r.date==='2021-11-16').portalPacketPages,438);
});
