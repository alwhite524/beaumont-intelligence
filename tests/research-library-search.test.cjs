const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const control = value => ({
  value,
  hidden: false,
  listeners: {},
  addEventListener(name, callback) { this.listeners[name] = callback; },
});

const search = control('');
const topic = control('all');
const meeting = control('all');
meeting.innerHTML = '';
const count = { textContent: '' };
const reset = control('');
search.focus = () => { search.focused = true; };
const empty = { hidden: false };
const rows = Array.from({ length: 3 }, () => ({ hidden: false, querySelector: () => null, dataset: {} }));
const groups = Array.from({ length: 2 }, () => ({ hidden: false }));
const topics = {
  hidden: false,
  querySelectorAll(selector) { return selector === '.record' ? rows : groups; },
  before(element) { this.results = element; },
};
const statuses = [{ textContent: '' }, { textContent: '' }];
const modes = ['documents', 'transcripts', 'minutes'].map(value => ({ ...control(value), checked: value === 'documents' }));
const document = {
  querySelector(selector) {
    return ({ '#search': search, '#topic': topic, '#meeting': meeting,
      '#topics': topics, '#count': count, '#empty': empty, '#reset-search': reset })[selector] || null;
  },
  querySelectorAll(selector) {
    return selector === '.library-hero .status span' ? statuses : selector === 'input[name="search-mode"]' ? modes : [];
  },
  createElement() { return { className: '', hidden: false, innerHTML: '' }; },
  addEventListener() {},
};
const records = [
  { title: 'Billboard staff report', url: 'https://documents.beaumontintelligence.com/billboard.pdf', date: '2026-09-01', item: 'J.1', topic: 'transportation', type: 'Archived document', body: 'Digital billboard agreement' },
  { title: 'Park plan', url: 'https://pub-beaumont.escribemeetings.com/filestream.ashx?DocumentId=1', date: '2026-08-18', item: 'G.2', topic: 'parks', type: 'Official City document', body: 'Park plan' },
  { title: '2018 transcript', url: '../transcripts/2018.txt', videoUrl: 'https://www.youtube.com/watch?v=abc', date: '2018-06-19', item: '', topic: 'council', type: 'Meeting transcript', body: '(5:25:07) Council discussed digital billboards.' },
];
records.push({ title: '2020 Council minutes', url: 'https://documents.beaumontintelligence.com/minutes.pdf', date: '2020-11-03', topic: 'council', type: 'Meeting minutes', body: 'WRCOG lawsuit authorization' });
records.push({ title: 'Workshop Word original', url: 'https://documents.beaumontintelligence.com/workshop-minutes.docx', date: '2025-04-22', topic: 'council', type: 'Meeting minutes', body: 'workshop budget' });
records.push({ title: '2016 Council minutes compilation', url: 'https://documents.beaumontintelligence.com/2016-minutes.pdf', date: '', topic: 'council', type: 'Meeting minutes', body: 'Norton Rose legal matter', annualCompilation: true, textPages: ['unrelated page', 'Norton Rose legal matter'], pageDates: ['2016-06-07', '2016-06-21'] });
records.push({title: 'Stewart RFP', url: '../briefings/2022-01-18-sources.html#item-17', date: '2022-01-18', topic: 'parks', type: 'Agenda item', body: 'Stewart solicitation'});
records.push({title: 'Council evidence', url: '../stewart-park-council-actions.html#q1', date: '2022-01-18', topic: 'parks', type: 'Council evidence summary', body: 'Stewart evidence'});
records.push({title: 'January transcript', url: '../transcripts/reader.html?date=2022-01-18', date: '2022-01-18', topic: 'council', type: 'Meeting transcript', body: '(04:52:53) Stewart solicitation'});
records.push({title: 'Split captions', url: '../transcripts/reader.html?date=2026-11-17', date: '2026-11-17', topic: 'council', type: 'Meeting transcript', videoUrl: 'https://www.youtube.com/watch?v=split', body: '(1:00:01) Discussion of the Cherry\n(1:00:04) Festival agreement with the\n(1:00:07) Cherries of the Pass.'});
const timers = new Map();
let timerId = 0;
const context = vm.createContext({
  window: { BI_RESEARCH_LIBRARY: records, BI_COUNCIL_MEETING_SOURCES: records.filter(record => record.date) }, document, URL, console,
  setTimeout(callback, delay) {
    assert.equal(delay, 300);
    timers.set(++timerId, callback);
    return timerId;
  },
  clearTimeout(id) { timers.delete(id); },
});
const finishTyping = () => {
  assert.equal(timers.size, 1);
  const [id, callback] = timers.entries().next().value;
  timers.delete(id);
  callback();
};
const typeQuery = () => {
  search.listeners.input();
  finishTyping();
};
vm.runInContext(fs.readFileSync('docs/documents/library-search.js', 'utf8'), context);

assert.match(meeting.innerHTML, /2026-09-01/);
assert.match(meeting.innerHTML, /2026-08-18/);
assert.doesNotMatch(meeting.innerHTML, /2018-06-19/);
assert.match(count.textContent, /3 source collections/);

search.value = 'agreement billboard'; typeQuery();
assert.match(topics.results.innerHTML, /Billboard staff report/);
search.value = ''; typeQuery();
search.value = 'bill';
search.listeners.input();
search.value = 'bill board';
search.listeners.input();
assert.match(count.textContent, /3 source collections/);
finishTyping();
assert.match(topics.results.innerHTML, /View document/);
assert.match(topics.results.innerHTML, /viewer\.html\?url=/);
assert.doesNotMatch(topics.results.innerHTML, /Watch video/);
assert.match(topics.results.innerHTML, /council-intelligence\.html#meeting-2026-09-01/);
modes[0].checked = false; modes[1].checked = true;
modes[1].listeners.change();
assert.match(topics.results.innerHTML, /Watch video at 5:25:07/);
assert.match(topics.results.innerHTML, /council-intelligence\.html#meeting-2018-06-19/);
assert.match(topics.results.innerHTML, /t=19507s/);
assert.match(count.textContent, /1 matching meeting transcript/);
modes[1].checked = false; modes[0].checked = true; modes[0].listeners.change();

search.value = '';
topic.value = 'transportation';
topic.listeners.change();
assert.match(count.textContent, /Showing 1 source document/);
assert.doesNotMatch(topics.results.innerHTML, /Meeting transcript/);

topic.value = 'all';
meeting.value = '2026-08-18';
meeting.listeners.change();
assert.match(count.textContent, /Showing 1 source document/);
assert.match(topics.results.innerHTML, /Park plan/);

modes[0].checked = false; modes[2].checked = true; meeting.value = 'all'; search.value = 'WRCOG';
modes[2].listeners.change();
assert.equal(topic.disabled, true);
assert.match(meeting.innerHTML, /2020-11-03/);
assert.doesNotMatch(meeting.innerHTML, /2018-06-19/);
assert.match(topics.results.innerHTML, /2020 Council minutes/);
assert.match(topics.results.innerHTML, /viewer.html/);
assert.doesNotMatch(topics.results.innerHTML, /Billboard staff report/);
search.value = 'workshop budget'; typeQuery();
assert.match(topics.results.innerHTML, /View minutes/);
assert.match(topics.results.innerHTML, /href="viewer\.html\?url=https%3A%2F%2Fdocuments\.beaumontintelligence\.com%2Fworkshop-minutes\.docx/);
search.value = 'budget workshop'; typeQuery();
assert.match(topics.results.innerHTML, /Workshop Word original/);
search.value = 'Rose Norton'; typeQuery();
assert.match(topics.results.innerHTML, /PDF page 2/);
search.value = 'Norton Rose'; typeQuery();
assert.match(topics.results.innerHTML, /June 21, 2016/);
assert.match(topics.results.innerHTML, /PDF page 2/);
assert.match(topics.results.innerHTML, /page=2/);
assert.doesNotMatch(topics.results.innerHTML, /June 7, 2016/);
search.value = 'absent phrase'; typeQuery();
assert.match(topics.results.innerHTML, /No minutes/);
modes[2].checked = false; modes[0].checked = true; search.value = 'Stewart'; modes[0].listeners.change();
assert.match(topics.results.innerHTML, /Open agenda item/);
assert.match(topics.results.innerHTML, /Read evidence summary/);
assert.match(topics.results.innerHTML, /href="..\/briefings\/2022-01-18-sources.html#item-17"/);
assert.doesNotMatch(topics.results.innerHTML, /viewer.html/);
modes[0].checked = false; modes[1].checked = true; modes[1].listeners.change();
assert.match(topics.results.innerHTML, /Read transcript/);
assert.match(topics.results.innerHTML, /href="..\/transcripts\/reader.html\?date=2022-01-18"/);
search.value = 'Cherry Festival agreement'; typeQuery();
assert.match(topics.results.innerHTML, /Watch video at 1:00:01/);
assert.match(topics.results.innerHTML, /t=3601s/);
assert.match(topics.results.innerHTML, /Cherry Festival agreement/);
search.value = 'agreement festival cherry'; typeQuery();
assert.match(topics.results.innerHTML, /Watch video at 1:00:01/);
search.value = 'Cherries of the Pass'; typeQuery();
assert.match(topics.results.innerHTML, /Split captions/);
const allMode = { ...control('all'), checked: true };
modes[1].checked = false;
modes.push(allMode);
search.value = 'Stewart'; typeQuery();
assert.match(topics.results.innerHTML, /January transcript/);
assert.match(topics.results.innerHTML, /Stewart RFP/);
search.value = 'Cherry Festival agreement'; typeQuery();
assert.match(topics.results.innerHTML, /Split captions/);
assert.match(topics.results.innerHTML, /Watch video at 1:00:01/);
search.value = 'council';
search.listeners.input();
search.listeners.keydown({ key: 'Enter' });
assert.equal(timers.size, 0);
const titles = [...topics.results.innerHTML.matchAll(/<h3>(.*?)<\/h3>/g)].map(match => match[1]);
assert.ok(titles.indexOf('2020 Council minutes') < titles.indexOf('2018 transcript'));

topic.value = 'parks'; meeting.value = '2026-08-18';
reset.listeners.click();
assert.equal(search.value, '');
assert.equal(topic.value, 'all');
assert.equal(meeting.value, 'all');
assert.equal(allMode.checked, true);
assert.equal(search.focused, true);
assert.match(count.textContent, /3 source collections/);

console.log('Research Library documents, transcripts and minutes behavior passed.');
