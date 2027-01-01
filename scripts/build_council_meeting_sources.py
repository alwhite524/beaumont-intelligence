"""Build the Council meeting video and agenda-packet source index."""
from __future__ import annotations

import hashlib
import json
import re
from datetime import datetime
from pathlib import Path
from urllib.parse import quote

from minutes_selection import preferred_minutes

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"


def transcript_ready(transcript: Path) -> bool:
    date = transcript.name[:10]
    header = transcript.read_text(encoding="utf-8", errors="replace")[:1500]
    # A supplied September 21 recording was originally filed under September 20.
    if date == "2021-09-20" and "hWXJxZzdk0k" in header:
        return False
    # This mislabeled file contains the December 17 recording.
    if date == "2024-12-09" and "QB2uSLjhfy8" in header:
        return False
    # Keep new intake unlisted until its meeting pages have been reviewed.
    if date in {"2021-09-07", "2021-09-21", "2021-10-05"}:
        return all((DOCS / "briefings" / f"{date}{suffix}.html").exists() for suffix in ("", "-sources"))
    return True


def meeting_records() -> list[dict[str, str | None]]:
    meetings: dict[str, dict[str, str | None]] = {}
    for transcript in sorted((DOCS / "transcripts").glob("*-city-council*transcript.txt")):
        if not transcript_ready(transcript):
            continue
        date = transcript.name[:10]
        try:
            datetime.strptime(date, "%Y-%m-%d")
        except ValueError:
            continue
        header = transcript.read_text(encoding="utf-8", errors="replace")[:1500]
        # The supplied April 18 file identifies the April 19 recording.
        if date == "2022-04-18" and "-37JAXNZwK8" in header:
            continue
        # The video is titled December 5, but its opening and the official
        # workshop minutes identify the Traffic Relief Plan meeting as Dec. 7.
        if date == "2023-12-05" and "KsCZYXTeb_A" in header and "December 7th" in header:
            continue
        # A supplied duplicate under November 7 contains the December 5
        # recording; do not assign it to the wrong Council meeting.
        if date == "2023-11-07" and "-YLkMmozf08" in header:
            continue
        video = re.search(r"https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]+", header)
        if not video:
            continue
        if date == "2021-06-21" and "June 1, 2021" in header:
            date = "2021-06-01"
        meetings.setdefault(date, {"date": date, "video": None, "packet": None})["video"] = video.group(0)

    manifest = json.loads((ROOT / "data" / "document-storage-manifest.json").read_text(encoding="utf-8"))
    candidates: dict[str, list[dict]] = {}
    for document in manifest["documents"]:
        path = document["path"]
        match = re.search(r"(\d{4}-\d{2}-\d{2}).*agenda-(?:package|packet).*\.pdf$", path, re.I)
        if match:
            candidates.setdefault(match.group(1), []).append(document)
    for date, documents in candidates.items():
        preferred = sorted(documents, key=lambda item: ("records/agenda-packets" not in item["path"], item["path"]))[0]
        meetings.setdefault(date, {"date": date, "video": None, "packet": None})["packet"] = preferred["url"]

    # These Stewart Park files contain the published agendas only.
    for date in ('2024-11-05', '2025-05-06'):
        record = meetings[date]
        if '/stewart-park/' in (record.get('packet') or ''):
            record['agenda'], record['packet'] = record['packet'], None

    # The supplied January 29 workshop PDF contains the agenda only.
    if '2025-01-29' in meetings and meetings['2025-01-29'].get('packet'):
        record = meetings['2025-01-29']
        record['agenda'], record['packet'] = record['packet'], None

    # Include standalone agendas without calling them full packets. Minutes are
    # selected from the minutes register below so alternate formats do not create
    # duplicate links.
    for document in manifest['documents']:
        if document.get('publication_status') == 'pending-upload':
            continue
        match = re.fullmatch(r'official-documents/(\d{4}-\d{2}-\d{2})/(agenda)\.pdf', document['path'])
        if match:
            date, kind = match.groups()
            record = meetings.setdefault(date, {'date': date, 'video': None, 'packet': None})
            record['agenda'] = document['url']
    register = json.loads((ROOT / 'data/budget/source-register.json').read_text(encoding='utf-8'))
    for source in register['sources']:
        date = source.get('councilMeetingDate')
        if not date or 'wrcog-restitution' not in source.get('relatedCenters', []):
            continue
        record = meetings.setdefault(date, {'date': date, 'video': None, 'packet': None})
        url = source.get('archivePath') or source.get('officialUrl')
        if source['documentType'] == 'Council Agenda' and not record.get('packet') and url and url.startswith('https://documents.beaumontintelligence.com/'):
            record.setdefault('agenda', url)
        if source['documentType'] not in ('Council Agenda', 'Council Minutes') and url:
            existing = [document['url'] for document in record.get('documents', [])]
            if url not in existing:
                record.setdefault('documents', []).append({'title': source['title'], 'url': url})

    # Dates in this catalog describe the meeting recorded, not the approving agenda.
    minutes = json.loads((ROOT / 'data/council/minutes-register.json').read_text(encoding='utf-8'))['documents']
    for minute in preferred_minutes(minutes):
        date = minute['date']
        if not date:
            continue
        record = meetings.setdefault(date, {'date': date, 'video': None, 'packet': None})
        existing = [d['url'] for d in record.get('documents', [])] + [record.get('minutes')]
        if minute['url'] in existing:
            continue
        is_pdf = minute['url'].lower().endswith('.pdf')
        if minute['kind'] == 'regular' and is_pdf:
            record['minutes'] = minute['url']
        else:
            title = minute['title']
            if is_pdf:
                title = 'Special meeting minutes PDF' if minute['kind'] == 'special' else 'Workshop minutes PDF'
            record.setdefault('documents', []).append({'title': title, 'url': minute['url']})

    legacy = meetings.setdefault('2015-11-03', {'date': '2015-11-03', 'video': None, 'packet': None})
    legacy['video'] = legacy.get('video') or 'https://www.youtube.com/watch?v=mokmwjT4ujs'
    video_registry = ROOT / 'data/council/video-links.json'
    if video_registry.exists():
        for video in json.loads(video_registry.read_text(encoding='utf-8'))['videos']:
            record = meetings.setdefault(video['date'], {'date': video['date'], 'video': None, 'packet': None})
            record['video'] = video['url']
            if video.get('scope'):
                record['videoScope'] = video['scope']
            elif 'coverage-unverified' in video.get('verificationStatus', ''):
                record['videoScope'] = 'coverage-unverified'
    for source in (ROOT / 'data/council').glob('*-interactive-agenda.json'):
        agenda_data = json.loads(source.read_text(encoding='utf-8'))
        if agenda_data.get('showMinutesLinks') is False:
            date = source.name[:10]
            record = meetings.setdefault(date, {'date': date, 'video': None, 'packet': None})
            record['showMinutesLinks'] = False
        if agenda_data.get('minutesUrl') and agenda_data.get('minutesFirstPage',1)>1:
            date = source.name[:10]
            record = meetings.setdefault(date, {'date': date, 'video': None, 'packet': None})
            if not record.get('minutes'):
                record['minutes'] = f"{agenda_data['minutesUrl']}#page={agenda_data['minutesFirstPage']}"
        if agenda_data.get('workshopVideoUrl'):
            date = source.name[:10]
            record = meetings.setdefault(date, {'date': date, 'video': None, 'packet': None})
            if agenda_data.get('videoUrl'):
                record['workshopVideo'] = agenda_data['workshopVideoUrl']
            else:
                record['video'] = agenda_data['workshopVideoUrl']
                record['videoScope'] = 'workshop'
    for agenda in sorted((DOCS / 'briefings').glob('????-??-??-sources.html')):
        date = agenda.name[:10]
        record = meetings.setdefault(date, {'date': date, 'video': None, 'packet': None})
        record['interactiveAgenda'] = 'briefings/' + agenda.name
    for briefing in sorted((DOCS / 'briefings').glob('????-??-??.html')):
        date = briefing.stem
        record = meetings.setdefault(date, {'date': date, 'video': None, 'packet': None})
        record['briefing'] = 'briefings/' + briefing.name
    for transcript in sorted((DOCS / 'transcripts').glob('*-city-council*transcript.txt')):
        if not transcript_ready(transcript):
            continue
        date = transcript.name[:10]
        if date == "2022-04-18" and "-37JAXNZwK8" in transcript.read_text(encoding="utf-8")[:1500]:
            continue
        destination = 'transcripts/reader.html?date=' + date
        if date == "2021-06-21" and "June 1, 2021" in transcript.read_text(encoding="utf-8")[:1500]:
            date = "2021-06-01"
            destination = 'transcripts/' + transcript.name
        elif transcript.name != f'{date}-city-council-transcript.txt' and date not in {'2021-01-19', '2023-05-30'}:
            destination = 'transcripts/' + transcript.name
        record = meetings.setdefault(date, {'date': date, 'video': None, 'packet': None})
        record['transcript'] = destination
        transcript_text = transcript.read_text(encoding='utf-8', errors='replace')
        if 'partial' in transcript.name or '[Transcript truncated]' in transcript_text or re.search(r'^Incomplete transcript:', transcript_text, re.M):
            record['transcriptIncomplete'] = True
    # Original City-hosted packets identified during the 2022 workshop review.
    historical_reviews = ROOT / 'data/council/2022-minutes-backed-reviews.json'
    if historical_reviews.exists():
        for date, review in json.loads(historical_reviews.read_text(encoding='utf-8')).items():
            record = meetings.setdefault(date, {'date': date, 'video': None, 'packet': None})
            if review.get('packet'):
                record['packet'] = review['packet']
            if review.get('agenda'):
                record['agenda'] = review['agenda']
            if review.get('specialAgenda'):
                documents = record.setdefault('documents', [])
                if not any(d.get('url') == review['specialAgenda'] for d in documents):
                    documents.append({'title': review.get('specialAgendaTitle', 'Special closed session agenda PDF'), 'url': review['specialAgenda']})
    # Restore portal packets whose public viewer access was checked during the
    # 2021 intake. Do not substitute them for archived copies for other dates.
    portal_inventory = ROOT / 'data/council/2021-late-portal-inventory.json'
    if portal_inventory.exists():
        for source in json.loads(portal_inventory.read_text(encoding='utf-8'))['meetings']:
            if source.get('portalViewerCheck') or source['date'] == '2021-10-19':
                record = meetings.setdefault(source['date'], {'date': source['date'], 'video': None, 'packet': None})
                record['packet'] = source['packet']
    # Preserve separately identified workshops on dates with regular sessions.
    separate_workshops = ROOT / 'data/council/separate-workshops.json'
    if separate_workshops.exists():
        for source in json.loads(separate_workshops.read_text(encoding='utf-8'))['records']:
            record = meetings.setdefault(source['date'], {'date': source['date'], 'video': None, 'packet': None})
            record['video'] = source['regularVideo']
            record['workshopVideo'] = source['workshopVideo']
            record['workshopCard'] = source['workshopCard']
    return sorted(meetings.values(), key=lambda item: item["date"], reverse=True)


def main() -> None:
    from standardize_interactive_agendas import main as standardize_agendas
    standardize_agendas()
    records = meeting_records()
    output = DOCS / "council-meeting-sources.js"
    output.write_text(
        "window.BI_COUNCIL_MEETING_SOURCES=" + json.dumps(records, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
        newline="\n",
    )
    compilations = [d for d in json.loads((ROOT / 'data/document-storage-manifest.json').read_text())['documents'] if re.fullmatch(r'official-documents/20\d{2}/20\d{2}-council-minutes\.pdf|minutes/(?:19|20)\d{2}(?:-19\d{2}|-alternate)?-council-minutes\.pdf', d['path'])]
    with output.open('a', encoding='utf-8', newline='\n') as stream:
        labels = {'1951-1956': 'January 1951–March 1956', '1956-1960': 'March 1956–September 1960', '1960-1965': 'September 1960–June 1965', '1965-1969': 'July 1965–February 1969', '1969-1970': 'March 1969–June 1970', '1970-1972': 'June 1970–February 1972', '1972-1973': 'February 1972–June 1973'}
        entries = []
        for doc in compilations:
            year = Path(doc['path']).name.removesuffix('-council-minutes.pdf')
            if year.endswith('-alternate'):
                entries.append({'year': year[:4], 'url': doc['url'], 'label': year[:4] + ' (alternate scan)'})
                continue
            entries.append({'year': year, 'url': doc['url'], **({'label': labels[year]} if year in labels else {})})
        stream.write('window.BI_COUNCIL_MINUTES_COMPILATIONS=' + json.dumps(entries, ensure_ascii=False) + ';\n')
    # Change the asset URL with the catalog so returning visitors fetch updates.
    version = hashlib.sha256(output.read_bytes()).hexdigest()[:12]
    for page in ('council-intelligence.html', 'council-minutes.html'):
        landing = DOCS / page
        landing_html, replacements = re.subn(
            r'council-meeting-sources\.js(?:\?v=[^"\s]*)?',
            f'council-meeting-sources.js?v={version}', landing.read_text(encoding='utf-8'),
        )
        if replacements != 1:
            raise ValueError(f'Expected one meeting catalog script reference on {page}')
        landing.write_text(landing_html, encoding='utf-8', newline='\n')
    library = DOCS / 'documents/index.html'
    library_html = re.sub(
        r'\.\./council-meeting-sources\.js(?:\?v=[^"\s]*)?',
        f'../council-meeting-sources.js?v={version}', library.read_text(encoding='utf-8'),
    )
    library.write_text(library_html, encoding='utf-8', newline='\n')
    print(f"Council meeting sources: {len(records)} meetings")


if __name__ == "__main__":
    main()
