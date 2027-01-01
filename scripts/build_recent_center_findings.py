"""Publish dated Council findings from the reviewed source dataset."""
import json
import re
from html import escape
from pathlib import Path
from urllib.parse import quote
from minutes_selection import preferred_minutes

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / 'docs'
RECORDS = json.loads((ROOT / 'data/council/recent-center-findings.json').read_text(encoding='utf-8'))['records']
MINUTES = preferred_minutes(json.loads((ROOT / 'data/council/minutes-register.json').read_text(encoding='utf-8'))['documents'])
START = '<!-- recent-center-findings:start -->'
END = '<!-- recent-center-findings:end -->'


def render_findings(page):
    records = sorted((r for r in RECORDS if r['page'] == page), key=lambda r: r['date'], reverse=True)
    if not records:
        return ''
    cards = []
    for r in records:
        candidates = [m for m in MINUTES if m.get('date') == r['date']]
        minute = next((m for m in candidates if m.get('kind') == 'regular'), candidates[0] if candidates else None)
        links = []
        minutes_url = r.get('minutesUrl') or (minute['url'] if minute else '')
        if minutes_url:
            url = minutes_url
            if url.split('#', 1)[0].endswith('.pdf'):
                url = 'documents/viewer.html?url=' + quote(url, safe='')
            label = 'Minutes (Word)' if minutes_url.endswith('.docx') else 'Minutes'
            links.append(f'<a href="{escape(url, quote=True)}">{label}</a>')
        elif r.get('meetingRecordUrl'):
            links.append(f'<a href="{escape(r["meetingRecordUrl"], quote=True)}">Transcript-based meeting record</a>')
        if r.get('videoUrl'):
            label = r.get('videoLabel', 'Video at discussion' if '&t=' in r['videoUrl'] else 'Full meeting video')
            links.append(f'<a href="{escape(r["videoUrl"], quote=True)}" target="_blank" rel="noopener">{label}</a>')
        if r.get('agendaUrl'):
            links.append(f'<a href="{escape(r["agendaUrl"], quote=True)}">Agenda and supporting documents</a>')
        if r['transcript']:
            transcript_label = 'Transcript' if r.get('agendaUrl') else 'Supplied transcript'
            transcript_url = ('transcripts/reader.html?date=' + r['date']) if r.get('agendaUrl') else 'transcripts/' + r['transcript']
            links.append(f'<a href="{escape(transcript_url, quote=True)}">{transcript_label}</a>')
        cards.append(f'<article class="story-card" id="{r["id"]}"><div class="eyebrow">{r["date"]} · Item {escape(r["item"])}</div><h3>{escape(r["title"])}</h3><p>{escape(r["summary"])}</p><p><strong>Evidence limit:</strong> {escape(r["limits"])}</p><p>{" · ".join(links)}</p></article>')
    if page == 'wastewater-treatment-plant-improvements.html':
        # This earlier reviewed finding has a hand-maintained meeting link and is
        # not in the generated findings dataset. Keep it in the dated sequence.
        existing = (DOCS / page).read_text(encoding='utf-8')
        pattern = r'<article class="story-card" id="finding-2022-04-19-18-19-wastewater">.*?</article>'
        preserved = re.search(pattern, existing, re.S)
        if preserved and not any('id="finding-2022-04-19-18-19-wastewater"' in card for card in cards):
            cards.append(preserved.group(0))
            cards.sort(key=lambda card: re.search(r'class="eyebrow">(\d{4}-\d{2}-\d{2})', card).group(1), reverse=True)
    return START + '\n<section class="section compact alt" id="recent-council-findings"><div class="wrap"><div class="section-heading"><div><div class="eyebrow">Additional Council evidence</div><h2>Decisions and planning discussions</h2><p>Meeting dates shown newest first.</p></div></div><p class="source-note">Findings cite linked records; transcript-only findings are identified and do not replace approved minutes. Automated transcripts may misidentify names and numbers; video playback has not been independently checked. Proposals and forecasts are not proof of adopted budgets, payments or completed work.</p><div class="story-grid">' + '\n'.join(cards) + '</div></div></section>\n' + END


def main(date=None):
    for page in sorted({r['page'] for r in RECORDS if date is None or r['date'] == date}):
        path = DOCS / page
        html = path.read_text(encoding='utf-8')
        if page in {'potrero-interchange-council-actions.html', 'pennsylvania-grade-separation-council-actions.html'} and START not in html:
            # Update integrated findings in place; never append an out-of-order block.
            cards = re.findall(r'<article class="story-card" id="([^"]+)">.*?</article>', render_findings(page), re.S)
            for card_id in cards:
                pattern = r'<article class="story-card" id="' + re.escape(card_id) + r'">.*?</article>'
                if len(re.findall(pattern, html, re.S)) != 1:
                    raise RuntimeError(f'Place new finding {card_id} on {page} in chronological order before rebuilding.')
                replacement = re.search(pattern, render_findings(page), re.S).group(0)
                html = re.sub(pattern, lambda _: replacement, html, count=1, flags=re.S)
            path.write_text(html, encoding='utf-8')
            continue
        if page == 'wastewater-treatment-plant-improvements.html' and START in html:
            # Preserve the surrounding historical sections and their existing order.
            html = re.sub(re.escape(START) + r'.*?' + re.escape(END), lambda _: render_findings(page), html, count=1, flags=re.S)
            path.write_text(html, encoding='utf-8')
            continue
        html = re.sub(re.escape(START) + r'.*?' + re.escape(END) + r'\n?', '', html, flags=re.S)
        assert html.count('</main>') == 1, page
        block = render_findings(page) + '\n'
        nav = re.search(r'<section\b[^>]*class="[^"]*page-nav-section[^"]*"[^>]*>', html)
        insertion = nav.start() if nav else html.index('</main>')
        path.write_text(html[:insertion] + block + html[insertion:], encoding='utf-8')
    print(f'Published {len(RECORDS)} findings across {len({r["center"] for r in RECORDS})} centers.')


if __name__ == '__main__':
    import argparse
    parser = argparse.ArgumentParser()
    parser.add_argument('--date', help='Rebuild only pages with findings for this meeting date')
    main(parser.parse_args().date)
