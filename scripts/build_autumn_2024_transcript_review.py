"""Publish minutes-backed autumn 2024 findings with links to supplied transcripts."""
import html
import json
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / 'docs'
DATES = ('2024-12-17', '2024-11-19', '2024-10-15')
START = '<!-- autumn-2024-transcript-review:start -->'
END = '<!-- autumn-2024-transcript-review:end -->'
findings = json.loads((ROOT / 'data/council/2024-autumn-center-review.json').read_text(encoding='utf-8'))['findings']
pages = sorted({p for f in findings if f['date'] in DATES for p in f['pages'] if p.endswith('-evidence.html')})
for page in pages:
    path = DOCS / page
    text = path.read_text(encoding='utf-8')
    if START in text:
        before, rest = text.split(START, 1)
        _, after = rest.split(END, 1)
        text = before + after.removeprefix('\n')
    groups = []
    for date in DATES:
        items = [f for f in findings if f['date'] == date and page in f['pages'] and page not in f.get('manualPages', [])]
        if not items:
            continue
        cards = []
        for f in items:
            minute_url = f'https://documents.beaumontintelligence.com/official-documents/{date}/council-minutes.pdf'
            viewer = 'documents/viewer.html?url=' + quote(minute_url, safe='') + '&amp;page=' + str(f['minutesPages'][0]) + '&amp;title=' + quote(date + ' Council minutes')
            cards.append('<article class="card"><h4>' + html.escape(f['title']) + '</h4><p>' + html.escape(f['summary']) + '</p><p><strong>Record limit:</strong> ' + html.escape(f['limit']) + '</p><p><a href="' + viewer + '">Minutes</a> · <a href="briefings/' + date + '-sources.html">Agenda and documents</a> · <a href="transcripts/reader.html?date=' + date + '">Supplied transcript</a></p></article>')
        groups.append('<details class="card"><summary>' + date + ' · ' + str(len(items)) + (' record' if len(items) == 1 else ' records') + '</summary>' + ''.join(cards) + '</details>')
    section = START + '\n<section class="section compact" id="autumn-2024-transcript-review"><div class="wrap narrow"><h2>2024 Council records and transcripts</h2><p>These historical findings are drawn from the reviewed minutes and agenda records. The supplied transcripts may contain recognition errors; playback has not been independently checked. Authorizations do not establish payment or completed work.</p>' + ''.join(groups) + '</div></section>\n' + END + '\n'
    if text.count('</main>') != 1:
        raise ValueError(f'Unexpected main element in {page}')
    path.write_text(text.replace('</main>', section + '</main>'), encoding='utf-8')
print(f'Updated {len(pages)} evidence pages.')
