// Normalize verified agenda-item video links into the Council model controls.
(async () => {
  const source = document.currentScript.src;
  const date = location.pathname.split('/').pop().slice(0, 10);
  let meeting = null;
  try {
    const response = await fetch(new URL('agenda-video-times.json', source));
    if (response.ok) meeting = (await response.json())[date] || null;
  } catch { /* Existing item links still work without the timestamp index. */ }
  const root = document.querySelector('main');
  if (!root) return;
  function timedLink(link) {
    try {
      const url = new URL(link.href, location.href);
      return /(^|\.)youtube\.com$/.test(url.hostname) && url.pathname === '/watch' && url.searchParams.has('v') && /^\d+s?$/.test(url.searchParams.get('t') || '');
    } catch { return false; }
  }
  function render() {
    for (const row of root.querySelectorAll('details.agenda-record')) {
      if (row.querySelector('.agenda-watch-links')) continue;
      const summary = row.querySelector('summary');
      const number = (summary?.querySelector('.agenda-number')?.textContent || summary?.textContent?.split(' · ')[0] || '').trim();
      const key = number.toUpperCase().replace(/[^A-Z0-9]/g, '');
      const links = [...row.querySelectorAll('a[href]')].filter(timedLink);
      const sources = links.map(link => {
        const label = link.textContent + ' ' + (link.getAttribute('aria-label') || '');
        return {href: link.href,
          consent: /consent/i.test(label + ' ' + (link.parentElement?.textContent || '')),
          qualifier: /public introduction/i.test(label) ? 'Public introduction' :
            /public report/i.test(label) ? 'Public report' :
            /recognition/i.test(label) ? 'Recognition' :
            /presentation/i.test(label) ? 'Presentation' :
            /\bvote\b/i.test(label) ? 'Vote' : '',
          approximate: /\baround\b|\bapproximate/i.test(label)};
      });
      if (!sources.length && Number.isInteger(meeting?.items?.[key])) {
        const url = new URL(meeting.video);
        url.searchParams.set('t', meeting.items[key] + 's');
        sources.push({href:url.href, consent:(meeting.consent || []).includes(key)});
      }
      // Some older agendas record a single section-level consent vote. Only
      // associate it with items whose own outcome explicitly says they were
      // approved with that calendar.
      if (!sources.length && /approved with the consent calendar/i.test(row.textContent)) {
        const section = row.closest('.agenda-section');
        const shared = section && [...section.querySelectorAll(':scope > p a[href]')].find(link => /consent vote/i.test(link.textContent) && timedLink(link));
        if (shared) sources.push({href:shared.href, consent:true});
      }
      if (!sources.length) {
        const note = meeting?.notes?.[key];
        const body = row.querySelector('.agenda-body, .agenda-document-list, .agenda-documents');
        if (note && body && !row.querySelector('.agenda-video-note')) {
          const p = document.createElement('p'); p.className = 'source-note agenda-video-note'; p.textContent = note; body.append(p);
        }
        continue;
      }
      const body = row.querySelector('.agenda-body, .agenda-document-list, .agenda-documents') || row;
      const holder = document.createElement('div'); holder.className = 'agenda-watch-links';
      for (const [i, item] of sources.entries()) {
        const p = document.createElement('p'); p.className = 'agenda-video-time';
        const a = document.createElement('a'); a.className = 'btn small'; a.href = item.href; a.target = '_blank'; a.rel = 'noopener';
        a.textContent = 'Watch discussion';
        a.setAttribute('aria-label', item.consent ? `Watch the consent vote for item ${number}` : `Watch discussion of item ${number}${sources.length > 1 ? ', recording ' + (i + 1) : ''}`);
        p.append(a);
        if (item.consent) p.append(' Shared consent vote');
        else if (item.qualifier) p.append(' ' + item.qualifier);
        if (item.approximate) p.append(' Approximate start');
        if (sources.length > 1) p.append(' Recording ' + (i + 1));
        holder.append(p);
      }
      // Add the marker first so the observer cannot duplicate controls.
      body.append(holder);
      for (const link of links) {
        const parent = link.parentElement;
        if (parent && parent.tagName === 'P' && parent.textContent.trim() === link.textContent.trim()) parent.remove();
        else link.remove();
      }
    }
  }
  render();
  new MutationObserver(render).observe(root, {childList:true, subtree:true});
})();
