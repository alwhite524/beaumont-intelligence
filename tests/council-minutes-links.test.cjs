const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const context = vm.createContext({window:{}});
vm.runInContext(fs.readFileSync('docs/council-meeting-sources.js','utf8'),context);
const records=context.window.BI_COUNCIL_MEETING_SOURCES;
const get=date=>records.find(r=>r.date===date);
const annualMinutesPages = {
  '2016-05-03': 95, '2016-05-17': 106, '2016-06-21': 127, '2016-08-02': 148,
  '2017-03-07': 40, '2017-04-04': 52, '2017-05-16': 75, '2017-06-20': 93,
  '2017-07-18': 101, '2017-12-19': 182,
};
const minutesRegister = JSON.parse(fs.readFileSync('data/council/minutes-register.json', 'utf8'));
for (const [date, page] of Object.entries(annualMinutesPages)) {
  const year = date.slice(0, 4);
  const source = get(date).minutes;
  assert.ok(source.endsWith(`/${year}-council-minutes.pdf#page=${page}`), `${date} minutes link`);
  const compilation = minutesRegister.documents.find(doc => doc.archivePath === `official-documents/${year}/${year}-council-minutes.pdf`);
  const dateLabel = new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', day: 'numeric', year: 'numeric' });
  assert.ok(compilation.textPages[page - 1].includes(dateLabel), `${date} starts on page ${page}`);
  assert.match(compilation.textPages[page - 1], /MINUTES/i);
}
assert.match(get('2026-11-17').minutes, /2026-12-01-city-council-agenda-package-889c59880751\.pdf#page=4$/);
const decemberAgenda = { window: {} };
vm.runInNewContext(fs.readFileSync('docs/briefings/2026-12-15-sources.js', 'utf8'), decemberAgenda);
const decemberMinutes = Object.values(decemberAgenda.window).flat().find(doc => doc.title === 'CC Minutes 12.01.2026');
assert.equal(get('2026-12-01').minutes, decemberMinutes.archiveUrl);
assert.equal(decemberMinutes.packet_page_start, 7);
assert.match(get('2025-10-21').minutes,/2025-10-21\/council-minutes/);
assert.match(get('2025-09-02').minutes,/2025-09-02\/council-minutes/);
assert.match(get('2020-03-17').minutes,/council-minutes/);
assert.ok(get('2020-03-17').documents.some(d=>d.url.includes('special-meeting-minutes')));
assert.equal(new Set(records.map(r=>r.date)).size,records.length);
assert.equal(context.window.BI_COUNCIL_MINUTES_COMPILATIONS.length,48);
for (let year = 2011; year <= 2014; year++) {
  assert.ok(context.window.BI_COUNCIL_MINUTES_COMPILATIONS.some(record => record.year === String(year) && record.url.endsWith(`/minutes/${year}-council-minutes.pdf`)));
  assert.ok(minutesRegister.documents.some(record => record.archivePath === `minutes/${year}-council-minutes.pdf` && record.textPages.length));
}
for (let year = 1996; year <= 2008; year++) {
  assert.ok(context.window.BI_COUNCIL_MINUTES_COMPILATIONS.some(record => record.year === String(year) && record.url.endsWith(`/minutes/${year}-council-minutes.pdf`)));
  assert.ok(minutesRegister.documents.some(record => record.archivePath === `minutes/${year}-council-minutes.pdf` && record.textPages.length));
}
assert.ok(get('1981-05-11').minutes.endsWith('/minutes/1981-05-11-council-minutes.pdf'));
assert.ok(context.window.BI_COUNCIL_MINUTES_COMPILATIONS.some(record => record.url.endsWith('/minutes/1993-alternate-council-minutes.pdf') && record.label === '1993 (alternate scan)'));
assert.ok(minutesRegister.documents.some(record => record.archivePath === 'minutes/1993-alternate-council-minutes.pdf' && record.textPages.length === 305));
assert.ok(context.window.BI_COUNCIL_MINUTES_COMPILATIONS.some(record => record.year === '1945-1950' && record.url.endsWith('/minutes/1945-1950-council-minutes.pdf')));
for (const years of ['1951-1956', '1956-1960', '1960-1965', '1965-1969', '1969-1970', '1970-1972', '1972-1973', '1980', '1981', '1983', '1984', '1985', '1986', '1987', '1988', '1989', '1990', '1991', '1992', '1993', '1994', '1995']) {
  assert.ok(context.window.BI_COUNCIL_MINUTES_COMPILATIONS.some(record => record.year === years && record.url.endsWith(`/minutes/${years}-council-minutes.pdf`)));
  const record = minutesRegister.documents.find(doc => doc.archivePath === `minutes/${years}-council-minutes.pdf`);
  assert.ok(record && record.kind === 'annual' && record.textPages.length > 0);
}
assert.ok(context.window.BI_COUNCIL_MINUTES_COMPILATIONS.some(record => record.year === '2009'));
assert.ok(context.window.BI_COUNCIL_MINUTES_COMPILATIONS.some(record => record.year === '2010'));
assert.ok(!get('2025-10-21').documents?.some(d => /Regular Council minutes|Word original/i.test(d.title)));
assert.ok(get('2025-04-29').documents.some(d => d.url.endsWith('special-meeting-minutes.docx') && d.title.includes('Word original')));
assert.match(get('2022-05-03').minutes, /council-minutes.pdf$/);
assert.ok(get('2022-05-03').documents.some(d => d.url.endsWith('special-meeting-minutes.pdf')));
assert.match(get('2023-04-18').minutes, /council-minutes.pdf$/);
assert.ok(get('2023-04-18').documents.some(d => d.url.endsWith('workshop-minutes.pdf')));
assert.match(get('2023-12-05').minutes, /council-minutes.pdf$/);
assert.ok(get('2023-12-05').documents.some(d => d.url.endsWith('special-meeting-minutes.pdf')));
assert.ok(get('2023-12-07').documents.some(d => d.url.endsWith('workshop-minutes.pdf')));
assert.equal(get('2016-05-03').video, 'https://www.youtube.com/watch?v=6LkeGBCOFto');
assert.equal(get('2016-05-17').video, 'https://www.youtube.com/watch?v=DhjjTmQbasc');
assert.match(get('2016-05-03').agenda, /2016-05-03\/agenda\.pdf$/);
assert.ok(get('2016-05-03').documents.some(d => d.url.includes('moss-levy-hartzheim')));
assert.equal(get('2016-06-21').video, 'https://www.youtube.com/watch?v=riGeL0bsumw');
assert.match(get('2016-06-21').agenda, /2016-06-21\/agenda\.pdf$/);
assert.ok(get('2016-06-21').documents.some(d => d.url.includes('norton-rose-fulbright')));
assert.ok(get('2016-06-21').documents.some(d => d.url.includes('mufg-union-bank')));
assert.ok(get('2016-06-21').documents.some(d => d.url.includes('mcfarlin-anderson')));
assert.equal(get('2017-06-20').video, 'https://www.youtube.com/watch?v=mvOn4a3IrsI');
assert.equal(get('2017-07-18').video, 'https://www.youtube.com/watch?v=XkKF7N5xJJ4');
assert.equal(get('2021-05-18').video, 'https://www.youtube.com/watch?v=XTyNP7tv33Q');
assert.match(get('2021-05-18').minutes, /2021-05-18\/council-minutes\.pdf$/);
assert.match(get('2026-08-04').minutes, /g-2-cc-minutes-08-04-2026\.pdf$/);
assert.ok(!get('2026-08-04').documents?.some(d => /minutes|Word original/i.test(d.title)));
assert.ok(records.every(record => !record.minutes || !(record.documents || []).some(d => /Regular Council minutes|Word original/i.test(d.title))));
const element = () => ({ children: [], append(...children) { this.children.push(...children); } });
const compilationList = element();
const meetingList = element();
const historical = element();
const archivePage = fs.readFileSync('docs/council-minutes.html', 'utf8');
Object.assign(context, {
  URL, URLSearchParams,
  document: {
    baseURI: 'https://beaumontintelligence.com/council-minutes.html',
    createElement: element,
    querySelector: selector => selector === '#minutes-compilations' ? compilationList : selector === '#historical-minutes' ? historical : meetingList,
  },
});
vm.runInContext(archivePage.match(/<script>([\s\S]*?)<\/script>/)[1], context);
const archiveLinks = meetingList.children.flatMap(year => year.children[1].children.map(item => item.children[0]));
const wordLink = archiveLinks.find(link => link.textContent.includes('October 20, 2026'));
const wordSource = new URL(wordLink.href, context.document.baseURI).searchParams.get('url');
const wordIndex = JSON.parse(fs.readFileSync('docs/documents/word-minutes.json', 'utf8'));
assert.ok(wordIndex.some(item => new URL(item.url, 'https://beaumontintelligence.com/documents/viewer.html').href === wordSource && item.text.trim()));
assert.ok(archiveLinks.some(link => new URL(link.href, context.document.baseURI).searchParams.get('url').endsWith('#page=187')));
assert.deepEqual(compilationList.children.map(group => group.children[0].textContent), [
  '2010s', '2000s', '1990s', '1980s', '1945-1973 (1974-1979 not available)',
]);
assert.equal(compilationList.children.reduce((total, group) => total + group.children[1].children.length, 0), 48);
assert.ok(!meetingList.children.some(group => ['1981', '2008'].includes(group.children[0].textContent)));
assert.ok(meetingList.children.every(group => group.name === 'minutes-sections'));
assert.ok(compilationList.children.every(group => group.name === 'compilation-decades'));
compilationList.children[0].open = true;
historical.open = false;
historical.ontoggle();
assert.ok(compilationList.children.every(group => !group.open));
console.log('Meeting dates, regular/special minutes and annual links passed.');
