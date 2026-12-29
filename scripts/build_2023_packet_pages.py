"""Build the eight 2023 packet-backed meeting pages from reviewed source inventories."""
import json
import re
from datetime import date
from html import escape
from pathlib import Path
from urllib.parse import urlencode

ROOT = Path(__file__).resolve().parents[1]
DATES = ['2023-08-01','2023-08-15','2023-09-19','2023-10-03','2023-10-17','2023-11-07','2023-11-21','2023-12-05']
ORDER = ['Public Hearing', 'Action', 'Consent', 'Presentation', 'Reports', 'Closed Session']

def e(value): return escape(str(value), quote=True)
def label(day):
    d=date.fromisoformat(day)
    return f'{d:%B} {d.day}, {d.year}'
def anchor(key): return 'item-'+key.lower().replace('.', '-')
def display_boundary_note(note):
    notes = {
        'One or more boundary pages need visual review.': 'Some document sections still need review.',
        'The final page repeats the description and pricing page separately bookmarked as Attachment B.': 'The final page repeats the description and pricing page listed separately as Attachment B.',
        'The supplied application shows pages 1–3 of a four-page form; page 4 is not present in this bookmarked section.': 'The supplied application shows pages 1–3 of a four-page form; page 4 is not present in this section.',
    }
    return notes.get(note, note)
def viewer(url,title,day,key):
    args={'url':url,'title':title,'agendaDate':day,'returnUrl':f'../briefings/{day}.html#{anchor(key)}','returnLabel':'Return to briefing item'}
    return '../documents/viewer.html?'+e(urlencode(args))
def section(heading):
    h=heading.upper()
    if 'CLOSED SESSION' in h:return 'Closed Session'
    if 'CONSENT CALENDAR' in h:return 'Consent'
    if 'PUBLIC HEARING' in h:return 'Public Hearing'
    if 'ACTION ITEMS' in h:return 'Action'
    if 'ANNOUNCEMENT' in h:return 'Presentation'
    return 'Reports'
def minutes_note(item):
    record=item.get('minutes')
    if not record:return 'See the official minutes for the meeting record.'
    text=record.get('motion','')
    return 'Minutes record: '+text if text else 'See the official minutes for the meeting record.'

def build(day):
    data=json.loads((ROOT/f'data/council/{day}-packet-inventory.json').read_text(encoding='utf-8'))
    items=data['items']; packet=data['packet']; minutes=data['minutes']; lab=label(day)
    template=(ROOT/'docs/briefings/2025-04-29.html').read_text(encoding='utf-8')
    template=template.replace('April 29, 2025',lab).replace('2025-04-29',day).replace('Council special meeting','Council meeting')
    a=template.index('<section class="card briefing-summary"'); b=template.index('</div></section></main>',a)
    coverage_note = 'Some documents are grouped together.' if data.get('boundaryStatus') == 'unverified' else ''
    transcript_available = data.get('transcriptAvailable', bool(data['video']))
    transcript_label = 'Read partial transcript' if data.get('transcriptIncomplete') else 'Read transcript'
    video_note = ('A meeting recording and transcript are available. Automated transcripts may contain errors; verify names, numbers, and votes against the recording.' if transcript_available else 'A meeting recording is available; a transcript has not been collected.' if data['video'] else 'No video or transcript has been collected for this meeting.')
    if data.get('transcriptNote'):
        video_note += ' ' + data['transcriptNote']
    if day == '2023-11-07':
        video_note += ' The transcript is incomplete and ends at 4:56:03; use the video for the remainder.'
    parts=[f'<section class="card briefing-summary" id="meeting-summary"><h2>Meeting summary</h2><p>{e(data["summary"])}</p><p class="source-note">{e(video_note)} {e(coverage_note)}</p><p>{f'<a href="../transcripts/reader.html?date={day}">{transcript_label} →</a> · ' if transcript_available else ''}<a href="{day}-sources.html">Interactive agenda →</a> · <a href="../council-intelligence.html#meeting-{day}">Back to meeting card →</a></p></section>']
    if data.get('workshopVideo'):
        parts.append(f'<section class="card briefing-summary" id="workshop"><h2>Separate workshop recording</h2><p>{e(data.get("workshopSummary", "The workshop was held separately from the regular meeting."))}</p><p class="source-note">The workshop agenda packet and transcript have not been collected.</p><p><a href="{e(data["workshopVideo"])}" target="_blank" rel="noopener">Watch workshop video ↗</a></p></section>')
    if day == '2023-12-05':
        special='https://documents.beaumontintelligence.com/official-documents/2023-12-05/special-meeting-minutes.pdf'
        parts.append(f'<section class="briefing-section"><h2>Special meeting</h2><article class="card briefing-item" id="item-special-reorganization"><h3>Council reorganization</h3><p>The special meeting included the annual selection of the Mayor and Mayor Pro Tem. A separate special-meeting agenda packet has not been collected.</p><p class="briefing-source"><a class="briefing-video-link" href="{e(data["video"])}&amp;t=2159s" target="_blank" rel="noopener">Watch at 0:35:59 ↗</a></p></article></section>')
    for sec in ORDER:
        selected=[i for i in items if section(i['sectionHeading'])==sec]
        if not selected:continue
        is_consent=sec=='Consent'
        parts.append('<details class="card consent-card"><summary><span class="consent-heading">Consent calendar</span></summary><div class="consent-body">' if is_consent else f'<section class="briefing-section"><h2>{e(sec)}</h2>')
        for item in selected:
            key=item['item']; aid=anchor(key); docs=item['documents']; minutes_record=item.get('minutes')
            tag='div' if is_consent else 'article'; cls='consent-item' if is_consent else 'card briefing-item'
            description = f'<p>{e(item["agendaDescription"])}</p>' if item.get("agendaDescription") else ""
            parts.append(f'<{tag} class="{cls}" id="{aid}"><h3>{e(key)} · {e(item["title"])}</h3>{description}<p>{e(minutes_note(item))}</p><p class="briefing-source">')
            links=[]
            if docs:
                first=min(docs,key=lambda doc: doc['page'])
                url=packet+'#page='+str(first['page'])
                links.append(f'<a href="{viewer(url,"Agenda item packet",day,key)}">View agenda item packet</a>')
            notes=list(dict.fromkeys(display_boundary_note(doc['boundaryNote']) for doc in docs if doc.get('boundaryNote')))
            if item.get('timestampSeconds') is not None:
                t=item['timestampSeconds'];stamp=f'{t//3600}:{t%3600//60:02}:{t%60:02}'
                links.append(f'<a class="briefing-video-link" href="{e(data["video"])}&amp;t={t}s" target="_blank" rel="noopener">{e(item.get("timestampLabel", "Watch at"))} {stamp} ↗</a>')
            parts.append(' · '.join(links)+('</p><p class="source-note">'+e(' '.join(notes))+'</p>' if notes else '</p>')+f'</{tag}>')
        parts.append('</div></details>' if is_consent else '</section>')
    template=template[:a]+''.join(parts)+template[b:]
    template=template.replace('</body>', '<script>const item=document.getElementById(location.hash.slice(1));const group=item?.closest(".consent-card");if(group){group.open=true;requestAnimationFrame(()=>item.scrollIntoView());}</script></body>', 1)
    (ROOT/f'docs/briefings/{day}.html').write_text(template,encoding='utf-8')

    header=(ROOT/'docs/briefings/2024-12-09-sources.html').read_text(encoding='utf-8')
    start=header.index('<div id="agenda-results">');end=header.index('<p><a href="../council-intelligence.html">',start)
    groups=[]
    for sec in ORDER:
        entries=[]
        for item in items:
            if section(item['sectionHeading'])!=sec:continue
            key=item['item'];rec=item.get('minutes');body=f'<p>{e(minutes_note(item))}</p>'
            if item.get('timestampSeconds') is not None:
                t=item['timestampSeconds'];stamp=f'{t//3600}:{t%3600//60:02}:{t%60:02}'
                body+=f'<p><a href="{e(data["video"])}&amp;t={t}s" target="_blank" rel="noopener">{e(item.get("timestampLabel", "Watch at"))} {stamp} ↗</a></p>'
            if item['documents']:
                body+='<div class="packet-documents">'
                for doc in item['documents']:
                    url=packet+'#page='+str(doc['page'])
                    note = f'<p class="source-note">{e(display_boundary_note(doc["boundaryNote"]))}</p>' if doc.get('boundaryNote') else ''
                    body+=f'<article class="packet-document"><div><strong>{e(doc["title"])}</strong>{note}</div><button class="btn small" data-document-url="{e(url)}" data-title="{e(doc["title"])}">View document</button></article>'
                body+='</div>'
            entries.append(f'<details class="agenda-record" id="{anchor(key)}" data-section="{e(sec)}"><summary><span class="agenda-number">{e(key)}</span><strong class="agenda-title">{e(item["title"])}</strong></summary><div class="agenda-body">{body}</div></details>')
        if entries:groups.append(f'<section class="agenda-section"><h2>{e(sec)}</h2>{"".join(entries)}</section>')
    if day == '2023-12-05':
        special='https://documents.beaumontintelligence.com/official-documents/2023-12-05/special-meeting-minutes.pdf'
        groups.insert(0,f'<section class="agenda-section"><h2>Special meeting</h2><details class="agenda-record" id="item-special-reorganization" data-section="Presentation"><summary><span class="agenda-number">Special</span><strong class="agenda-title">Council reorganization</strong></summary><div class="agenda-body"><p>The special meeting included the annual selection of the Mayor and Mayor Pro Tem. A separate special-meeting agenda packet has not been collected.</p><p><a href="{e(data["video"])}&amp;t=2159s" target="_blank" rel="noopener">Watch at 0:35:59 ↗</a></p></div></details></section>')
    header=header[:start]+'<div id="agenda-results">'+''.join(groups)+'</div>'+header[end:]
    header=header.replace('December 9, 2024',lab).replace('2024-12-09',day)
    header=re.sub(r'<p class="lead-copy">.*?</p>',f'<p class="lead-copy">Browse {len(items)} agenda entries and their packet documents.</p>',header,count=1)
    actions=f'<div class="status-actions"><a class="btn" href="{e(packet)}" target="_blank" rel="noopener">Open full packet ↗</a>'
    if data['video']:
        actions+=f'<a class="btn" href="{e(data["video"])}" target="_blank" rel="noopener">Watch full meeting ↗</a>'
    if data.get('workshopVideo'):
        actions+=f'<a class="btn" href="{e(data["workshopVideo"])}" target="_blank" rel="noopener">Watch separate workshop ↗</a>'
    if transcript_available:
        actions+=f'<a class="btn" href="../transcripts/reader.html?date={day}">{transcript_label} →</a>'
    actions+='</div>'
    header=re.sub(r'<div class="status-actions">.*?</div>',lambda _:actions,header,count=1)
    header=re.sub(r'<p class="source-note">(?:<strong>Source coverage:</strong>\s*)?.*?</p>',f'<p class="source-note"><strong>Source coverage:</strong> {e(coverage_note)} {e(video_note)}</p>',header,count=1)
    header=re.sub(r'<details class="meeting-recording">.*?</details>','',header,count=1)
    header=header.replace('<option>Meeting</option><option>Recognitions</option><option>Action</option>',''.join(f'<option>{e(x)}</option>' for x in ORDER))
    header=re.sub(r'<script type="application/json" id="agenda-config">.*?</script>',f'<script type="application/json" id="agenda-config">{json.dumps({"date":day,"label":lab,"minutesUrl":minutes})}</script>',header,count=1)
    header=header.replace('</head>','<style>@media(max-width:650px){.agenda-record summary{grid-template-columns:3.25rem minmax(0,1fr) auto;gap:10px}.agenda-record summary strong{grid-column:2;grid-row:1}.agenda-record summary::after{grid-column:3;grid-row:1}}</style></head>')
    (ROOT/f'docs/briefings/{day}-sources.html').write_text(header.replace('<strong>Source coverage:</strong> ', '').replace('<strong>Video navigation:</strong> ', ''),encoding='utf-8')

if __name__=='__main__':
    for day in DATES:
        build(day)
        print(day,'built')
