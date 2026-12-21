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
test('restored meeting timestamps appear on both pages and collapse the consent vote',()=>{
  const dates=['2024-02-06','2024-02-20','2024-03-05','2024-03-19','2024-04-30','2024-05-07','2024-09-03'];
  for (const date of dates) {
    const review=JSON.parse(read(`data/council/${date}-interactive-agenda.json`));
    const timed=review.items.filter(i=>Number.isInteger(i.timestampSeconds));
    const consent=timed.find(i=>i.item==='G');
    const distinct=timed.filter(i=>!consent||!i.item.startsWith('G.')||i.timestampSeconds!==consent.timestampSeconds);
    const agenda=read(`docs/briefings/${date}-sources.html`);
    const briefing=read(`docs/briefings/${date}.html`);
    const offsets=html=>[...html.matchAll(/href="https:\/\/www\.youtube\.com\/watch\?v=[^"&]+&amp;t=(\d+)s"/g)].map(m=>Number(m[1]));
    assert.deepEqual(offsets(agenda).sort((a,b)=>a-b),distinct.map(i=>i.timestampSeconds).sort((a,b)=>a-b),date);
    if (consent) {
      assert.equal(offsets(briefing).filter(t=>t===consent.timestampSeconds).length,1,date);
      for (const item of distinct.filter(i=>i.item.startsWith('G.'))) {
        assert.ok(offsets(briefing).includes(item.timestampSeconds),`${date} ${item.item}`);
      }
    }
    for (const item of distinct.filter(i=>/^[IJ]\.|^C\.1$/.test(i.item))) {
      assert.ok(offsets(briefing).includes(item.timestampSeconds),`${date} ${item.item}`);
    }
  }
});
test('July 16 keeps both recordings and links only the shared consent motion and pulled items',()=>{
  const meeting = meetings.find(record => record.date === '2024-07-16');
  assert.equal(meeting.video, 'https://www.youtube.com/watch?v=G9AkPFIz8BA');
  assert.equal(meeting.workshopVideo, 'https://www.youtube.com/watch?v=sc4JenZV1TE');
  assert.equal(meeting.videoScope, undefined);
  assert.equal(meeting.showMinutesLinks, false);
  for (const page of [meeting.interactiveAgenda, meeting.briefing]) {
    const html = read('docs/'+page);
    assert.doesNotMatch(html, /<a\b[^>]*href="[^"]*(?:council-minutes\.pdf|title=Approval\+of\+June\+18\+minutes)/);
    assert.doesNotMatch(html, /<button\b[^>]*data-minutes-page=/);
    const offsets = [...html.matchAll(/href="https:\/\/www\.youtube\.com\/watch\?v=G9AkPFIz8BA&amp;t=(\d+)s"/g)]
      .map(match => Number(match[1]));
    assert.equal(offsets.length, 33, page);
    for (const offset of [5558,15924,15984]) {
      assert.equal(offsets.filter(time => time === offset).length, 1, page);
    }
    assert.ok(html.includes(meeting.workshopVideo+'&amp;t=454s'), page);
  }
});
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
