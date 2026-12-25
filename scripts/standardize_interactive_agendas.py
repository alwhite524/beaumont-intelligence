"""Apply the December 1 Council agenda layout to published meeting agendas."""
import json
import re
from datetime import date
from html import escape, unescape
from pathlib import Path
from urllib.parse import parse_qs, urlencode, urlsplit

BRIEFINGS = Path(__file__).resolve().parents[1] / 'docs/briefings'
STYLE = '<link rel="stylesheet" href="archived-agenda.css?v=2">'
SCRIPT = '<script src="archived-agenda.js" defer></script>'
CALENDARS = ('Public Hearing', 'Action', 'Consent')
CALENDAR_NAMES = {
    'Public hearings': 'Public Hearing',
    'Action items': 'Action',
    'Consent calendar': 'Consent',
}
SECTION = re.compile(r'<section class="agenda-section">.*?</section>', re.S)
ROW = re.compile(r'<details class="agenda-record"[^>]*>.*?</details>', re.S)
PACKET_LINK = re.compile(
    r'<li><a href="([^"]*viewer\.html\?[^"]*)">([^<]+)</a>\s*'
    r'<small>\(pp\. (\d+)–(\d+)\)</small></li>'
)


def section_name(section):
    return re.search(r'<h2>(.*?)</h2>', section, re.S)[1].strip()


def calendar_order(name):
    return CALENDARS.index(name) if name in CALENDARS else len(CALENDARS)


def convert_packet_links(page):
    documents = []

    def convert_row(match):
        number = re.search(r'class="agenda-number">([^<]+)', match[0])
        if not number:
            return match[0]

        def convert_link(link):
            href, title, start, end = link.groups()
            query = parse_qs(urlsplit(unescape(href)).query)
            source = query['url'][0]
            if query.get('page') != [start] or '/records/agenda-packets/' not in source:
                return link[0]
            source += '#page=' + start
            documents.append(dict(
                item=unescape(number[1]), title=unescape(title).strip(), archiveUrl=source,
                packet_page_start=int(start), packet_page_end=int(end),
            ))
            viewer = '../documents/viewer.html?' + urlencode({'url': source, 'title': unescape(title).strip()})
            return (f'<li class="packet-document"><div><strong>{title}</strong>'
                    f'<p class="source-note">Packet pages {start}–{end}</p></div>'
                    f'<a class="btn small" href="{escape(viewer)}" data-title="{escape(unescape(title).strip())}">View document</a></li>')

        return PACKET_LINK.sub(convert_link, match[0])

    return ROW.sub(convert_row, page), documents


def standardize(path):
    page = path.read_text(encoding='utf-8')
    back_script = '<script src="../site-back.js?v=agenda-back" defer></script>'
    page = re.sub(r'<script src="\.\./site-back\.js(?:\?[^"]*)?" defer></script>', back_script, page)
    if back_script not in page:
        page = page.replace('</body>', back_script + '</body>')
    page = page.replace('<link rel="stylesheet" href="archived-agenda.css">', '')
    if STYLE not in page:
        page = page.replace('</head>', STYLE + '</head>')
    if 'source-results' in page:
        # Keep every document in an item when a title or attachment matches.
        page = re.sub(
            r"docs=(\w+)\.filter\(x=>\(f\.value==='all'\|\|x\.section===f\.value\)"
            r"&&\(!term\|\|`([^`]+)`\.toLowerCase\(\)\.includes\(term\)\)\)",
            lambda m: (
                f'matches=new Set({m[1]}.filter(x=>`{m[2]}`.toLowerCase().includes(term)).map(x=>x.item)),'
                f"docs={m[1]}.filter(x=>(f.value==='all'||x.section===f.value)&&matches.has(x.item))"
            ), page,
        )
        return page

    day = date.fromisoformat(path.name[:10])
    label = f'{day:%B} {day.day}, {day.year}'
    template = (BRIEFINGS / '2026-12-01-sources.html').read_text(encoding='utf-8')
    header = re.search(r'<header class="app-header">.*?</header>', template, re.S)[0]
    page = re.sub(r'<header class="app-header">.*?</header>', lambda _: header, page, count=1, flags=re.S)
    if 'class="preview-banner"' not in page:
        banner = f'<div class="preview-banner"><strong>Archived interactive agenda</strong><span>{label}</span></div>'
        page = page.replace(header, banner + header, 1)
    page = re.sub(r'<(?:div|p) class="eyebrow">[^<]*</(?:div|p)>\s*(?=<h1)', '', page, count=1)
    heading = 'Interactive Council workshop agenda' if 'data-meeting-type="workshop"' in page else 'Interactive council agenda'
    page = re.sub(r'<h1>[^<]+</h1>', f'<div class="eyebrow">{label}</div><h1>{heading}</h1>', page, count=1)
    page = page.replace('<main id="main" class="wrap section">', '<main id="main"><section class="section compact"><div class="wrap narrow">')
    page = re.sub(r'<main id="main" class="section">\s*<div class="wrap narrow">', '<main id="main"><div class="wrap narrow agenda-page">', page, count=1)
    page = page.replace('<input id="agenda-search" type="search">', '<input id="agenda-search" type="search" placeholder="Search agenda items and attachments…">')
    if day.isoformat() == '2015-11-03' and '</noscript></main>' in page:
        page = page.replace('</noscript></main>', '</noscript></div></section></main>')
    if 'rel="icon"' not in page:
        page = page.replace('</head>', '<link rel="icon" href="../favicon.png"></head>')

    # Keep existing section values, including links and filters that rely on them.
    for old, new in CALENDAR_NAMES.items():
        page = page.replace(f'<h2>{old}</h2>', f'<h2>{new}</h2>')
        page = page.replace(f'<option>{old}</option>', f'<option value="{old}">{new}</option>')
    sections = list(SECTION.finditer(page))
    ordered = iter(sorted((m[0] for m in sections), key=lambda section: calendar_order(section_name(section))))
    page = SECTION.sub(lambda _: next(ordered), page)
    if day.isoformat() == '2015-11-03' and 'id="agenda-section"' not in page:
        options = '<option value="all">All sections</option>' + ''.join(
            f'<option>{escape(name)}</option>' for name in sorted(
                (section_name(match[0]) for match in sections), key=calendar_order,
            )
        )
        page = re.sub(
            r'(<label for="agenda-search">.*?</label><input id="agenda-search"[^>]*>)',
            lambda match: '<div class="agenda-toolbar"><div>' + match[1] + '</div>'
            '<label>Section<select id="agenda-section">' + options + '</select></label></div>',
            page, count=1,
        )
        page = re.sub(r'historical-agenda\.js(?:\?v=[^"]+)?', 'historical-agenda.js?v=2', page)

    page = re.sub(r'<summary><b>([^<]+)</b>', r'<summary><span class="agenda-number">\1</span>', page)
    page = re.sub(r'<summary>([^<]+?) · ([^<]+)</summary>',
                  r'<summary><span class="agenda-number">\1</span><strong>\2</strong></summary>', page)

    page = re.sub(
        r'(<button class="btn small secondary" data-document="[^"]+" data-title="[^"]+">)'
        r'([^<]+)</button>(<small>Packet pp\. [^<]+</small>)',
        r'<div class="packet-document"><div><strong>\2</strong><p class="source-note">\3</p></div>'
        r'\1View document</button></div>',
        page,
    )
    page, documents = convert_packet_links(page)
    if not path.with_suffix('.js').exists():
        if not documents:
            for row in ROW.finditer(page):
                number = re.search(r'class="agenda-number">([^<]+)', row[0])
                if not number:
                    continue
                for url, title in re.findall(r'data-document="([^"]+/official-documents/[^"]+)" data-title="([^"]+)"', row[0]):
                    documents.append(dict(item=unescape(number[1]), title=unescape(title), archiveUrl=unescape(url)))
        if documents:
            content = ',\n'.join('  ' + json.dumps(document, ensure_ascii=False) for document in documents)
            path.with_suffix('.js').write_text(f'window.BI_ARCHIVED_AGENDA_SOURCES = [\n{content}\n];\n', encoding='utf-8')

    if '<body data-item-document-links>' in page and 'id="viewer-dialog"' not in page:
        dialog = ('<dialog class="viewer-dialog" id="viewer-dialog" aria-label="Agenda document viewer">'
                  '<header><strong id="viewer-title">Agenda document</strong>'
                  '<button class="btn small" id="viewer-close" type="button">Close document</button></header>'
                  '<p class="viewer-fallback"><a id="viewer-original" target="_blank" rel="noopener">Open viewer in a new tab ↗</a></p>'
                  '<iframe id="viewer-frame" title="Agenda document viewer"></iframe></dialog>')
        page = page.replace('</main>', '</main>' + dialog, 1)
    if '<dialog id="viewer-dialog">' in page:
        page = page.replace('<dialog id="viewer-dialog">', '<dialog id="viewer-dialog" class="viewer-dialog" aria-label="Agenda document viewer">')
        page = re.sub(
            r'(<strong id="viewer-title"></strong>)<button id="viewer-close">Close</button>',
            r'<header>\1<button id="viewer-close" class="btn small" type="button">Close document</button></header>',
            page,
        )
    if 'id="viewer-title"' in page and 'id="viewer-original"' not in page:
        fallback = '<p class="viewer-fallback"><a id="viewer-original" target="_blank" rel="noopener">Open viewer in a new tab ↗</a></p>'
        page = re.sub(r'(?=<iframe id="viewer-frame")', lambda _: fallback, page, count=1)
    if SCRIPT not in page:
        page = page.replace('</body>', SCRIPT + '</body>')
    if day.year == 2024:
        # Keep the source page ranges in the catalog for the PDF viewer, not in the card.
        page = re.sub(r'<p class="source-note">(?:Packet pages [0-9]+[–-][0-9]+|<small>Packet pp\. [^<]+</small>)</p>', '', page)
        source = BRIEFINGS.parents[1] / 'data' / 'council' / f'{day.isoformat()}-interactive-agenda.json'
        outcomes = {}
        if source.exists():
            outcomes = {str(item['item']): item['outcome']
                        for item in json.loads(source.read_text(encoding='utf-8')).get('items', [])
                        if item.get('outcome')}
        def tidy_item(match):
            row = match[0]
            if 'data-minutes-page=' in row or re.search(r'<a[^>]*>View official minutes', row):
                row = re.sub(r'<p class="source-note">Official minutes · PDF page [0-9]+\.</p>', '', row)
                row = re.sub(r'Official minutes · PDF page [0-9]+\. (Video offset from the supplied transcript\.)', r'\1', row)
            number = re.search(r'class="agenda-number">([^<]+)', row)
            outcome = outcomes.get(unescape(number[1])) if number else None
            if outcome:
                visible = unescape(re.sub('<[^>]+>', ' ', row))
                if outcome not in visible and not re.search(r'Minutes record:|Recorded outcome:|Minutes outcome:', visible, re.I):
                    row = row.replace('<div class="agenda-body">',
                                      f'<div class="agenda-body"><p><strong>Minutes record:</strong> {escape(outcome)}</p>', 1)
            return row
        page = ROW.sub(tidy_item, page)
        page = page.replace(' and includes its packet page range', '')
    return page


def main():
    timestamp_index = BRIEFINGS / 'agenda-video-times.json'
    timestamp_dates = json.loads(timestamp_index.read_text(encoding='utf-8')) if timestamp_index.exists() else {}
    timestamp_script = '<script src="agenda-video-times.js" defer></script>'
    for page in sorted(BRIEFINGS.glob('????-??-??-sources.html')):
        updated = standardize(page)
        if (page.name[:10] in timestamp_dates and timestamp_script not in updated
                and 'data-item-document-links' not in updated):
            updated = updated.replace('</body>', timestamp_script + '</body>', 1)
        if updated != page.read_text(encoding='utf-8'):
            page.write_text(updated, encoding='utf-8')


if __name__ == '__main__':
    main()

