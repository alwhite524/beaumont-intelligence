const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const review = JSON.parse(fs.readFileSync('data/council/2021-minutes-backed-reviews.json','utf8'))['2021-10-19'];
const inventory = JSON.parse(fs.readFileSync('data/council/2021-10-19-portal-bookmark-leads.json','utf8'));
const agenda = fs.readFileSync('docs/briefings/2021-10-19-sources.html','utf8');

test('October 19 grouped documents use the visually checked packet ranges', () => {
  for (const item of inventory.items) {
    const published = review.documentsByItem[item.item];
    assert.equal(published.length, item.documents.length);
    item.documents.forEach((doc, index) => {
      assert.equal(doc.visuallyCheckedStart, true);
      assert.deepEqual(published[index].slice(1), [doc.page,doc.visuallyCheckedEndPage]);
    });
  }
});

test('October 19 item 13 keeps both documents in the same agenda row', () => {
  const row = agenda.match(/<details class="agenda-record" id="item-13">[\s\S]*?<\/details>/)[0];
  assert.match(row, /#page=230/);
  assert.match(row, /data-end-page="236"/);
  assert.match(row, /#page=237/);
  assert.match(row, /data-end-page="432"/);
  assert.match(row, /Watch discussion/);
});

test('wastewater finding retains the prior 2022 finding in date order', () => {
  const page = fs.readFileSync('docs/wastewater-treatment-plant-improvements.html','utf8');
  const older = page.indexOf('finding-2022-04-19-18-19-wastewater');
  const current = page.indexOf('finding-2021-10-19-13-wastewater-change-order-21');
  const later = page.indexOf('finding-2015-12-01-4-c-wastewater-treatment-plant-improvements');
  assert.ok(older >= 0 && older < current && current < later);
  assert.match(page, /not to exceed \$213,164\.76/);
});
