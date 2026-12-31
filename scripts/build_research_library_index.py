"""Build the browser-side Research Library index from archived and City-hosted records."""
from __future__ import annotations

import json
import re
from pathlib import Path

from minutes_selection import preferred_minutes
from historical_meeting_reviews import load_reviews
from audit_library_records import index_audit_attachments

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"


def title_from_path(path: str) -> str:
    name = Path(path).stem
    name = re.sub(r"^(g|i|j)-\d+-", "", name, flags=re.I)
    return " ".join(word.upper() if word in {"cip", "cfd", "rctc", "ots", "eir", "mou"} else word.title()
                    for word in name.replace("_", "-").split("-") if word)


def agenda_item(path: str) -> str:
    match = re.search(r"/(g|i|j)-(\d+)-", path, re.I)
    return f"{match.group(1).upper()}.{match.group(2)}" if match else ""


def topic_for(text: str) -> str:
    value = text.lower()
    rules = [
        ("parks", ("park", "recreation", "beaumont nights")),
        ("transportation", ("street", "traffic", "interchange", "pennsylvania", "vehicle", "bike", "transport")),
        ("utilities", ("wastewater", "sewer", "solid waste", "water master")),
        ("environment", ("sustainability", "climate", "eir", "environment")),
        ("money", ("budget", "finance", "bond", "grant", "economic", "cfd", "sponsorship", "warrant", "accounts receivable")),
        ("growth", ("billboard", "planning", "development", "agreement", "short-term rental")),
        ("public-safety", ("police", "flock", "axon", "traffic safety", "animal control")),
    ]
    return next((topic for topic, words in rules if any(word in value for word in words)), "government")


records: list[dict] = []
manifest = json.loads((ROOT / "data" / "document-storage-manifest.json").read_text(encoding="utf-8"))
minutes = json.loads((ROOT / "data/council/minutes-register.json").read_text(encoding="utf-8"))["documents"]
minutes_paths = {record['archivePath'] for record in minutes}
for doc in manifest["documents"]:
    if doc['path'] in minutes_paths:
        continue
    path = doc["path"]
    parts = path.split("/")
    date = next((part for part in parts if re.fullmatch(r"\d{4}-\d{2}-\d{2}", part)), "")
    title = title_from_path(path)
    records.append({"title": title, "url": doc["url"], "date": date, "item": agenda_item(path),
                    "topic": topic_for(title), "type": "Archived document", "body": title})

financial_register = json.loads((ROOT / "data" / "financial-document-register.json").read_text(encoding="utf-8"))
archive_urls = {document["path"]: document["url"] for document in manifest["documents"]}
for document in financial_register["documents"]:
    relative_path = (ROOT / document["localPath"]).relative_to(DOCS).as_posix()
    records.append({
        "title": document["title"],
        "url": archive_urls.get(relative_path, "../" + relative_path),
        "date": "",
        "item": "",
        "topic": "money",
        "type": "Financial audit" if document["type"] == "audit" else "Adopted budget",
        "body": f'{document["title"]} fiscal year {document["fiscalYear"]}',
    })

if not any(record["date"] == "2026-09-01" and record["type"] == "Archived document" for record in records):
    source_text = (DOCS / "briefings" / "2026-09-01-sources.js").read_text(encoding="utf-8")
    for item, section, title, doc_id in re.findall(r"\['([^']+)','([^']+)','([^']+)',(\d+)\]", source_text):
        records.append({"title": title, "url": f"https://pub-beaumont.escribemeetings.com/filestream.ashx?DocumentId={doc_id}",
                        "date": "2026-09-01", "item": item, "topic": topic_for(title),
                        "type": "Official City document", "body": f"{item} {section} {title}"})

for transcript in sorted((DOCS / "transcripts").glob("*-city-council*transcript.txt"), reverse=True):
    date = transcript.name[:10]
    body = transcript.read_text(encoding="utf-8", errors="replace")
    # The supplied video title says Dec. 5, but the transcript and workshop
    # minutes identify the Traffic Relief Plan session as Dec. 7.
    if date == "2023-12-05" and "KsCZYXTeb_A" in body[:1500] and "December 7th" in body[:1500]:
        continue
    if date == "2023-11-07" and "-YLkMmozf08" in body[:1500]:
        continue
    if date == "2021-06-21" and "June 1, 2021" in body[:1500]:
        date = "2021-06-01"
    video_match = re.search(r"https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]+", body[:1000])
    transcript_url = f'../transcripts/reader.html?date={date}' if transcript.name == f'{date}-city-council-transcript.txt' or date in {'2021-01-19', '2023-05-30'} else f'../transcripts/{transcript.name}'
    label = 'partial City Council transcript' if date == '2021-01-19' else 'Council workshop transcript' if date == '2023-05-30' else 'City Council transcript'
    records.append({"title": f"{date} {label}", "url": transcript_url,
                    "videoUrl": video_match.group(0) if video_match else "", "date": date, "item": "",
                    "topic": "council", "type": "Meeting transcript", "body": body})

historical = json.loads((ROOT / 'data/council/2015-11-03.json').read_text(encoding='utf-8'))
for agenda_path in sorted((ROOT / 'data/council').glob('*-agenda.json')):
    agenda = json.loads(agenda_path.read_text(encoding='utf-8'))
    for doc in agenda.get('documents', []):
        official_url = doc.get('officialUrl')
        url = doc.get('archiveUrl') or official_url
        source = {'officialUrl': official_url} if official_url else {}
        existing = next((record for record in records if record['url'] == url), None)
        if existing:
            existing.update(title=doc['title'], item=doc['item'], body=doc['title'] + ' ' + doc.get('itemTitle', ''), **source)
            continue
        records.append({'title': doc['title'], 'url': url, **source,
                        'date': agenda['date'], 'item': doc['item'],
                        'topic': topic_for(doc['title']), 'type': 'Official City document',
                        'body': doc['title']})

for date in ['2025-03-18', '2024-04-02', '2024-06-04', '2018-04-17', '2017-09-19']:
    source = ROOT / f'data/council/{date}-interactive-agenda.json'
    if not source.exists():
        continue
    agenda = json.loads(source.read_text(encoding='utf-8'))
    for item in agenda['items']:
        anchor = 'item-' + item['item'].lower().replace('.', '-')
        outcome = item.get('outcome')
        body = item['title'] + (' Official minutes record: ' + outcome if outcome else '')
        records.append({'title': item['title'], 'url': f'../briefings/{date}-sources.html#{anchor}',
                        'date': date, 'item': item['item'], 'topic': topic_for(item['title']),
                        'type': 'Agenda item', 'videoUrl': agenda['videoUrl'],
                        'body': body})

quarter_review = load_reviews()
for date in ['2025-03-04', '2025-04-01', '2025-04-15', '2024-10-01', '2024-10-15', '2024-11-19', '2024-12-03', '2024-12-17']:
    path = ROOT / f'data/council/{date}-agenda.json'
    if not path.exists():
        continue
    packet = json.loads(path.read_text(encoding='utf-8'))
    for item in packet['items']:
        records.append({'title': item['title'], 'url': f'../briefings/{date}-sources.html#item-' + item['item'].lower().replace('.', '-'),
                        'date': date, 'item': item['item'], 'topic': topic_for(item['title']), 'type': 'Agenda item',
                        'body': item['title'] + ' Published description: ' + item.get('description', '') + ' Published recommendation: ' + item.get('recommendation', '')})

if quarter_review:
    for date, review in quarter_review.items():
        agenda = json.loads((ROOT / f'data/council/{date}-agenda.json').read_text(encoding='utf-8'))
        for item in agenda['items']:
            outcome = review['items'].get(item['item'], {})
            records.append({'title': item['title'], 'url': f'../briefings/{date}-sources.html#item-{item["item"]}',
                            'date': date, 'item': item['item'], 'topic': topic_for(item['title']),
                            'type': 'Agenda item', 'body': item['title'] + ' Published recommendation: ' + item['recommendation'] + ' Minutes record: ' + outcome.get('minutesRecord', '')})

seen = {record['url'] for record in records}
for item in historical['items']:
    for doc in item['documents']:
        if doc['url'] in seen:
            continue
        seen.add(doc['url'])
        records.append({'title': doc['title'], 'url': doc['url'], 'date': historical['date'],
                        'item': item['item'], 'topic': topic_for(doc['title']),
                        'type': 'Official City document', 'body': doc['title'] + ' ' + item['notes']})

for minute in preferred_minutes(minutes):
    url = minute['url']
    if not url.startswith(('http://', 'https://')):
        url = '../' + url
    records.append({"title": minute['title'], "url": url, "date": minute['date'],
                    "item": "", "topic": "council", "type": "Meeting minutes",
                    "body": "\n".join(minute['textPages']) or "Text unavailable; open the scanned minutes to read.",
                    "textAvailable": any(page.strip() for page in minute['textPages']),
                    "annualCompilation": minute['kind'] == 'annual',
                    "textPages": minute['textPages'] if minute['kind'] == 'annual' else [],
                    "pageDates": minute.get('pageDates', [])})

findings = json.loads((ROOT / 'data/council/recent-center-findings.json').read_text(encoding='utf-8'))['records']
for finding in findings:
    records.append({'title': finding['title'], 'url': '../' + finding['page'] + '#' + finding['id'],
                    'date': finding['date'], 'item': finding['item'], 'topic': topic_for(finding['title']),
                    'type': 'Council evidence summary', 'videoUrl': finding.get('videoUrl', ''),
                    'body': finding['center'] + ' ' + finding['summary'] + ' ' + finding['limits']})

center_actions = ROOT / 'data/center-recent-actions.json'
if center_actions.exists():
    for action in json.loads(center_actions.read_text(encoding='utf-8'))['records']:
        records.append({'title': action['title'],
                        'url': '../' + action['center'] + '-evidence.html#sync-' + action['id'],
                        'date': action['date'], 'item': action['item'],
                        'topic': topic_for(action['title']), 'type': 'Council evidence summary',
                        'body': action['summary'] + ' ' + action['evidence'] + ' ' + action['limit']})

index_audit_attachments(records, (DOCS / "budget-audits.html").read_text(encoding="utf-8"))
output = "window.BI_RESEARCH_LIBRARY=" + json.dumps(records, ensure_ascii=False, separators=(",", ":")) + ";\n"
(DOCS / "documents" / "library-index.js").write_text(output, encoding="utf-8")
import hashlib
version = hashlib.sha256((DOCS / 'documents/library-index.js').read_bytes()).hexdigest()[:12]
library_page = DOCS / 'documents/index.html'
html = library_page.read_text(encoding='utf-8')
html, count = re.subn(r'library-index\.js(?:\?v=[^"\s]*)?', f'library-index.js?v={version}', html)
assert count == 1, 'Expected one Research Library catalog reference'
library_page.write_text(html, encoding='utf-8')
print(f"Research Library index: {len(records)} records")
