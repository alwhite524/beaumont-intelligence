"""Build source-audited packet agendas without overwriting reviewed outcomes."""
import ast
import hashlib
import json
import re
from datetime import date as Date
from html import escape
from pathlib import Path
from urllib.parse import urlencode

ROOT=Path(__file__).resolve().parents[1]
DATES=['2025-03-04','2025-03-18','2025-04-01','2025-04-15']
SECTIONS=['Public Hearing','Action','Consent','Presentation','Reports','Closed Session']

def label_for(date):
    d=Date.fromisoformat(date)
    return f'{d:%B} {d.day}, {d.year}'

def load_packet(date):
    return json.loads((ROOT/f'data/council/{date}-agenda.json').read_text(encoding='utf-8'))

def load_review(date):
    path=ROOT/f'data/council/{date}-interactive-agenda.json'
    return json.loads(path.read_text(encoding='utf-8')) if path.exists() else None

def merged_items(packet,review):
    outcomes={i['item']:i for i in (review or {}).get('items',[])}
    rows=[]
    for item in packet['items']:
        row=dict(item)
        prior=outcomes.get(item['item'],{})
        row.update({k:prior[k] for k in ['outcome','page','timestampSeconds'] if k in prior})
        rows.append(row)
    present={i['item'] for i in rows}
    rows.extend(i for i in outcomes.values() if i['item'] not in present)
    return rows

def viewer(url,title,**options):
    return '../documents/viewer.html?'+escape(urlencode(dict(url=url,title=title,**options)),quote=True)

def build_page(date, source_namespace='BI_SPRING'):
    packet=load_packet(date);review=load_review(date);items=merged_items(packet,review)
    label=label_for(date)
    manifest=json.loads((ROOT/'data/document-storage-manifest.json').read_text(encoding='utf-8'))
    verified={r['url'] for r in manifest['documents'] if r.get('sha256') and r.get('publication_status')!='pending-upload'}
    required=[packet['agendaUrl'],packet['packetArchiveUrl']]+[d['archiveUrl'] for d in packet['documents']]
    packet['audit']['archiveComplete']=all(url.split('#',1)[0] in verified for url in required)
    (ROOT/f'data/council/{date}-agenda.json').write_text(json.dumps(packet,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    minutes=json.loads((ROOT/'data/council/minutes-register.json').read_text(encoding='utf-8'))['documents']
    workshop_session=packet.get('meetingType')=='workshop'
    minute_kind='workshop' if workshop_session else 'regular'
    minute=next((m for m in minutes if m['date']==date and m['kind']==minute_kind),None)
    minutes_url=minute['url'] if minute else (review or {}).get('minutesUrl')
    show_minutes_links=(review or {}).get('showMinutesLinks',True)
    minutes_first_page=1 if minute else (review or {}).get('minutesFirstPage',1)
    minutes_count=len(minute['textPages']) if minute else (review or {}).get('minutesPageCount')
    video=(review or {}).get('videoUrl')
    transcript=ROOT/f'docs/transcripts/{date}-city-council-transcript.txt'
    if not video and 'videoUrl' not in (review or {}) and transcript.exists():
        match=re.search(r'https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]+',transcript.read_text(encoding='utf-8')[:1500])
        if match:video=match[0]
    timestamp_links_only=(review or {}).get('timestampLinksOnly',False)
    item_document_links=(review or {}).get('itemDocumentLinks',False)
    groups=[]
    consent_time=next((item.get('timestampSeconds') for item in items
                       if item['section']=='Consent' and item['title'].casefold()=='consent calendar'),None)
    for section in SECTIONS:
        rows=[]
        for item in items:
            if item['section']!=section:continue
            key=item['item'];title=item['title'];anchor=escape(item.get('id') or 'item-'+key.lower().replace('.','-'),quote=True)
            docs=[d for d in packet['documents'] if d['item']==key]
            body=''
            if item.get('description'):body+='<p><strong>Published agenda description:</strong> '+escape(item['description'])+'</p>'
            if item.get('recommendation'):body+='<p><strong>Published recommendation:</strong> '+escape(item['recommendation'])+'</p>'
            if item.get('outcome'):
                body+='<p><strong>Minutes record:</strong> '+escape(item['outcome'])+'</p>'
                if show_minutes_links and not timestamp_links_only:
                    body+=f'<button class="btn small secondary" data-minutes-page="{item["page"]}" data-title="{escape(label+" minutes · "+key,quote=True)}">View minutes page {item["page"]}</button>'
            elif minutes_url:
                body+='<p class="source-note">See the official minutes for this entry.</p>'
            timestamp=item.get('timestampSeconds')
            shares_consent_time=(section=='Consent' and consent_time is not None
                                 and timestamp==consent_time and title.casefold()!='consent calendar')
            if video and timestamp is not None and not shares_consent_time:
                hours, remainder=divmod(timestamp,3600)
                minutes, seconds=divmod(remainder,60)
                href=escape(f'{video}&t={timestamp}s',quote=True)
                body+=f'<p><a class="text-link" href="{href}" target="_blank" rel="noopener">Watch at {hours}:{minutes:02d}:{seconds:02d} ↗</a></p>'
            if docs and not timestamp_links_only:
                body+=f'<h3>Staff reports and attachments ({len(docs)})</h3><div class="packet-documents">'
                for d in docs:
                    body+=f'<article class="packet-document"><div><strong>{escape(d["title"])}</strong><p class="source-note">Packet pages {d["packet_page_start"]}–{d["packet_page_end"]}</p></div><button class="btn small" data-document-url="{escape(d["archiveUrl"],quote=True)}" data-title="{escape(d["title"],quote=True)}">View document</button></article>'
                body+='</div>'
            elif not timestamp_links_only:body+='<p class="source-note">No supporting material is listed for this entry.</p>'
            if item_document_links:
                def item_viewer(url, title):
                    return viewer(url,title,agendaDate=date,returnUrl=f'../briefings/{date}-sources.html#{anchor}',returnLabel=f'Return to agenda item {key}')

                if docs:
                    body+='<h3>Staff reports and attachments</h3><div class="packet-documents">'
                    for document in docs:
                        document_title=document['title']
                        body+=(f'<div class="packet-document"><div><strong>{escape(document_title)}</strong>'
                               f'<p class="source-note">Packet pages {document["packet_page_start"]}–{document["packet_page_end"]}</p></div>'
                               f'<a class="btn small" href="{item_viewer(document["archiveUrl"],document_title)}" aria-label="{escape("View "+document_title,quote=True)}">View document</a></div>')
                    body+='</div>'
                if show_minutes_links and item.get('page') and minutes_url:
                    source=f'{minutes_url.split("#",1)[0]}#page={item["page"]}'
                    body+=f'<p><a class="text-link" href="{item_viewer(source,"Official meeting minutes")}">View official minutes · page {item["page"]}</a></p>'
                elif not docs:
                    body+=f'<p><a class="text-link" href="{item_viewer(packet["agendaUrl"],"Published agenda")}">View published agenda</a></p>'
            rows.append(f'<details class="agenda-record" id="{anchor}" data-section="{escape(section,quote=True)}"><summary><span class="agenda-number">{escape(key)}</span><strong>{escape(title)}</strong></summary><div class="agenda-body">{body}</div></details>')
        if rows:groups.append(f'<section class="agenda-section"><h2>{escape(section)}</h2>{"".join(rows)}</section>')
    actions='<div class="status-actions">'
    if video:
        video_label='Open workshop video' if workshop_session else 'Open meeting video'
        actions+=f'<a class="btn" href="{escape(video,quote=True)}" target="_blank" rel="noopener">{video_label} ↗</a>'
    actions+=f'<button class="btn secondary" data-document-url="{packet["agendaUrl"]}" data-title="{escape(label+" published agenda",quote=True)}">View published agenda ({packet["agendaPageCount"]} pages)</button><button class="btn secondary" data-document-url="{packet["packetArchiveUrl"]}" data-title="{escape(label+" full agenda packet",quote=True)}">View full packet ({packet["packetPages"]:,} pages)</button>'
    if show_minutes_links and minutes_url:
        page_count=f' ({minutes_count} pages)' if minutes_count else ''
        actions+=f'<button class="btn secondary" data-minutes-page="{minutes_first_page}" data-title="{escape(label+" official minutes",quote=True)}">View official minutes{page_count}</button>'
    workshop=(review or {}).get('workshopVideoUrl')
    if workshop:
        actions+=f'<a class="btn secondary" href="{escape(workshop,quote=True)}" target="_blank" rel="noopener">Watch joint workshop ↗</a>'
    if transcript.exists():
        transcript_label='Read workshop transcript' if workshop else 'Read collected transcript'
        actions+=f'<a class="btn secondary" href="../transcripts/reader.html?date={date}">{transcript_label}</a>'
    actions+=f'<a class="btn secondary" href="../council-meeting-sources.html">Available meeting sources</a></div>'
    if timestamp_links_only:actions=''
    coverage=packet['audit'].get('sourceCoverage') or f'All {len(packet["documents"])} City-listed supporting documents matched item by item to the supplied {packet["packetPages"]:,}-page packet bookmarks. Each report and attachment opens from the document archive and includes its packet page range. This verifies the source inventory, not the substantive accuracy of every page.'
    if review and any(item.get('outcome') for item in review['items']):
        coverage+=' Recorded decisions are cited to the official minutes.'
    if review:
        review['sourceCoverage']=coverage
        review['packetArchiveUrl']=packet['packetArchiveUrl']
        review['documentsSource']=f'data/council/{date}-agenda.json'
        (ROOT/f'data/council/{date}-interactive-agenda.json').write_text(json.dumps(review,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    nav='Item timestamps are unavailable. Use the meeting video above to watch the full recording.'
    if any(item.get('timestampSeconds') is not None for item in items):
        nav='Timestamped links open the recording at the item or shared discussion. The full recording is available above.'
    elif date=='2025-03-18':nav='YouTube advertises automatic English captions, but a usable caption track was not retrieved. '+nav
    elif workshop:nav='The available recording and transcript cover the joint Planning Commission workshop. The official minutes document the closed and regular session agenda below.'
    elif not video:nav='A meeting recording is unavailable for this date.'
    if timestamp_links_only:
        nav='Item timestamps are unavailable for this meeting.'
        if any(item.get('timestampSeconds') is not None for item in items):
            nav='Select a timestamp to open the recording at the item or shared discussion.'
    nav=(review or {}).get('timestampBasis') or nav
    # Preserve the timing audit in the review data while simplifying the displayed note.
    navigation_notes = {
        'Recording offsets were matched to the timed transcript and checked against the official minutes. Consent items share one timestamp unless pulled for discussion.':
            'Consent items share one video link unless pulled for discussion.',
        'Video offsets are matched to the City recording’s timed captions. The eight consent items share the consent vote timestamp. Items J.2 through J.6 share the separate combined action vote.':
            'The eight consent items share the consent vote link. Items J.2 through J.6 share the combined action vote.',
        'Video offsets are matched to the City recording’s timed captions. The nine routine consent items share one timestamp. Items G.3 and G.10 have separate timestamps for their discussions.':
            'The nine routine consent items share one video link. Items G.3 and G.10 have separate discussion links.',
        'Timestamps were matched to the City recording’s timed captions. The consent calendar has one shared vote link.':
            'The consent calendar has one shared vote link.',
        'Timestamps use the reviewed recording offsets. Consent items G.1–G.4 share a link, and item G.5 has its own link.':
            'Consent items G.1–G.4 share a video link; item G.5 has its own link.',
    }
    navigation_notes['Timestamps use the recording transcript. The consent calendar has one shared link, with separate links for 8.b and 8.d. The recording ends as Council moves into closed session.'] = 'The consent calendar has one shared link, with separate links for 8.b and 8.d. The recording ends as Council moves into closed session.'
    navigation_notes['Offsets use the supplied transcript. The consent calendar shares one timestamp. Item 9.d has its own timestamp because Council pulled it for separate discussion.'] = 'The consent calendar shares one video link. Item 9.d has its own link because Council pulled it for separate discussion.'
    navigation_notes['Timestamps are matched to the City recording’s timed captions. G.1 through G.4 were approved together and use the shared consent vote link.'] = 'G.1 through G.4 were approved together and use the shared consent vote link.'
    navigation_notes['Offsets use the collected YouTube transcript. Consent items share one timestamp, with a separate timestamp for G.9.'] = 'Consent items share one video link, with a separate link for G.9.'
    for original, display in navigation_notes.items():
        nav = nav.replace(original, display)
    recording=''
    if video and not timestamp_links_only:
        vid=video.split('v=')[1]
        recording=f'<details class="meeting-recording"><summary>Watch the collected meeting recording</summary><iframe title="{escape(label)} City Council recording" loading="lazy" src="https://www.youtube-nocookie.com/embed/{vid}" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></details>'
    tree=ast.parse((ROOT/'scripts/build_video_interactive_agendas.py').read_text(encoding='utf-8'))
    template=next(n.value.value for n in ast.walk(tree) if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='page' for t in n.targets) and isinstance(n.value,ast.Constant) and isinstance(n.value.value,str) and n.value.value.startswith('<!doctype'))
    template=template.replace('Historical meeting · Official minutes and video','Historical meeting · Published agenda and supporting documents')
    if workshop_session:
        template=template.replace('<body>', '<body data-meeting-type="workshop">', 1)
        template=template.replace('LABEL Interactive Agenda', 'LABEL Interactive Workshop Agenda')
    if (review or {}).get('reviewedOn'):
        template=template.replace('November 13, 2026', label_for(review['reviewedOn']), 1)
    template=template.replace('Search COUNT recorded agenda entries, expand an item, and open its official minutes page or the meeting recording.','Search COUNT agenda entries, expand an item, and open its reports, attachments, minutes or collected video.')
    template=re.sub(r'<p class="source-note"><strong>Video navigation:</strong>.*?</p>',lambda m:'<p class="source-note"><strong>Video navigation:</strong> '+escape(nav)+'</p>',template)
    template=re.sub(r'<details class="meeting-recording">.*?</details>',lambda m:recording,template)
    template=template.replace('Search items and minutes outcomes','Search agenda items, attachments and minutes outcomes').replace('Outcomes above are attributed to the official minutes.','Published recommendations and cited minutes outcomes are separate.')
    if timestamp_links_only:
        if not item_document_links or not show_minutes_links:
            template=re.sub(r'<dialog class="viewer-dialog".*?</dialog>', '', template)
        template=template.replace('Search COUNT agenda entries, expand an item, and open its reports, attachments, minutes or collected video.',
                                  'Search or filter COUNT agenda entries. Find meeting sources on the Council meeting card.')
        template=template.replace('Search agenda items, attachments and minutes outcomes','Search agenda items and minutes outcomes')
        template=template.replace('<p><a href="../council-intelligence.html">Council Intelligence</a> · <a href="../council-meeting-sources.html">Available meeting sources</a></p>','')
    if item_document_links:
        template=template.replace('<body>','<body data-item-document-links>',1)
        template=re.sub(r'<p class="lead-copy">.*?</p>',
                        '<p class="lead-copy">Search or filter COUNT agenda entries. Expand an item to open its supporting documents'
                        + (' or jump to the recorded discussion' if video else '') + '.</p>',template,count=1)
        if not video:
            template=re.sub(r'<p class="source-note"><strong>Video navigation:</strong>.*?</p>','',template)
        template=template.replace('read official minutes outcomes and open the supplied meeting video.',
                                  'open archived documents and read recorded outcomes.')
        template=template.replace('Search agenda items and minutes outcomes','Search agenda items and attachments')
    config=json.dumps(dict(date=date,minutesUrl=(minutes_url or '') if show_minutes_links else '',label=label)).replace('<','\\u003c')
    values=dict(LABEL=escape(label),COUNT=str(len(items)),ACTIONS=actions,COVERAGE=escape(coverage),VIDEOID='',OPTIONS=''.join(f'<option>{escape(s)}</option>' for s in SECTIONS),GROUPS=''.join(groups),MINUTESURL=escape(minutes_url or packet['agendaUrl'],quote=True),CONFIG=config)
    page=re.sub(r'\b(?:'+'|'.join(values)+r')\b',lambda m:values[m[0]],template)
    workshop_timestamp=(review or {}).get('workshopTimestamp')
    if workshop and workshop_timestamp:
        seconds=workshop_timestamp['seconds']
        hours,remainder=divmod(seconds,3600)
        minutes,seconds_part=divmod(remainder,60)
        href=escape(f'{workshop}&t={seconds}s',quote=True)
        title=escape(workshop_timestamp['title'])
        section=('<section class="agenda-section"><h2>Joint workshop recording</h2>'
                 f'<p><a class="text-link" href="{href}" target="_blank" rel="noopener">'
                 f'{title} ({hours}:{minutes:02d}:{seconds_part:02d}) ↗</a></p></section>')
        page=page.replace('</main>',section+'\n</main>',1)
    version=hashlib.sha256((ROOT/'docs/briefings/video-agendas.js').read_bytes()).hexdigest()[:12]
    page=page.replace('src="video-agendas.js"',f'src="video-agendas.js?v={version}"')
    if date != '2025-04-01':
        page=page.replace('</head>','<style>.packet-document{display:grid;grid-template-columns:1fr auto;gap:15px;align-items:center;padding:14px 0;border-bottom:1px solid var(--line)}.packet-document p{margin:6px 0}.packet-document strong{overflow-wrap:anywhere}@media(max-width:650px){.packet-document{grid-template-columns:1fr}}</style></head>')
    if date == '2025-04-01':
        banner = (f'<div class="preview-banner"><strong>Archived interactive agenda</strong>'
                  f'<span>{escape(label)} · {len(items)} agenda items · {len(packet["documents"])} supporting documents</span></div>')
        page = page.replace('<header class="app-header">', banner + '<header class="app-header">')
        page = page.replace(
            f'<div class="eyebrow">Historical meeting · Published agenda and supporting documents</div><h1>{escape(label)} interactive Council agenda</h1>',
            f'<div class="eyebrow">{escape(label)}</div><h1>Interactive council agenda</h1>',
        )
        page = re.sub(r'<p class="lead-copy">.*?</p>',
                      '<p class="lead-copy">Search or filter the agenda, then expand an item to open its reports and attachments.</p>',
                      page, count=1)
        page = page.replace('</head>', '<link rel="icon" href="../favicon.png"><link rel="stylesheet" href="archived-agenda.css"></head>')
        page = page.replace('aria-label="Official minutes viewer"', 'aria-label="Agenda document viewer"')
        page = page.replace('title="Official minutes PDF viewer"', 'title="Agenda document viewer"')
        page = page.replace('</body>', '<script src="../site-back.js" defer></script></body>') + '\n'
    page_path=ROOT/f'docs/briefings/{date}-sources.html'
    page_path.write_text(page.replace('<strong>Source coverage:</strong> ', '').replace('<strong>Video navigation:</strong> ', ''),encoding='utf-8')
    if item_document_links:
        from standardize_interactive_agendas import standardize
        page_path.write_text(standardize(page_path),encoding='utf-8')
    name=source_namespace+'_'+date.replace('-','_')+'_SOURCES'
    (ROOT/f'docs/briefings/{date}-sources.js').write_text('window.'+name+'='+json.dumps(packet['documents'],ensure_ascii=False)+';\n',encoding='utf-8')
    print(date,len(items),'entries;',len(packet['documents']),'supporting documents; archive verified:',packet['audit']['archiveComplete'])
    return packet,items

def build(dates=None, source_namespace='BI_SPRING'):
    dates=DATES if dates is None else dates
    packets=[build_page(date,source_namespace) for date in dates]
    path=ROOT/'docs/search-index.js';prefix='window.BI_SEARCH_INDEX = '
    records=json.loads(path.read_text(encoding='utf-8')[len(prefix):].strip().removesuffix(';'))
    for p,items in packets:
        url=f'briefings/{p["date"]}-sources.html'
        description=f'{p["packetPages"]:,}-page Council packet and {len(p["documents"])} supporting documents in the document archive.'
        agenda_title=' Interactive Council Workshop Agenda' if p.get('meetingType')=='workshop' else ' Interactive Council Agenda'
        replacement=dict(title=label_for(p['date'])+agenda_title,url=url,category='Council Intelligence',description=description,text=description+' '+' '.join(i['title']+' '+i.get('recommendation','')+' '+i.get('outcome','') for i in items))
        found=False
        for record in records:
            for row in record.get('value',[]) if 'value' in record else [record]:
                if row.get('url')==url:row.update(replacement);found=True
        if not found:records.append(replacement)
    path.write_text(prefix+json.dumps(records,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')

if __name__=='__main__':build()
