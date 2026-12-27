// Add recording links to both static and filter-rendered agenda entries.
(async () => {
  const date = location.pathname.split('/').pop().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
  let meeting;
  try {
    const response = await fetch(new URL('agenda-video-times.json', document.currentScript.src));
    if (!response.ok) return;
    meeting = (await response.json())[date];
  } catch {
    return;
  }
  if (!meeting) return;

  const results = document.querySelector('#agenda-results, #source-results, #agenda-list') || document.querySelector('main');
  if (!results) return;

  function addLink(container, seconds, label) {
    const time = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
      .map((part, index) => index ? String(part).padStart(2, '0') : part).join(':');
    const destination = new URL(meeting.video);
    destination.searchParams.set('t', seconds + 's');
    const link = document.createElement('a');
    link.className = 'text-link';
    link.href = destination.href;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = label + ' at ' + time;
    const line = document.createElement('p');
    line.className = 'agenda-video-time';
    line.append(link);
    container.append(line);
  }

  function renderLinks() {
    for (const row of results.querySelectorAll('details.agenda-record')) {
      const summary = row.querySelector('summary');
      if (!summary) continue;
      const number = summary.querySelector('.agenda-number')?.textContent ||
        summary.textContent.split(' · ')[0];
      const item = number.toUpperCase().replace(/[^A-Z0-9]/g, '');
      const seconds = meeting.items[item];
      if (row.querySelector('.agenda-video-time, .agenda-video-note')) continue;
      const body = row.querySelector('.agenda-body, .agenda-document-list, .agenda-documents') || row;
      // The current Council model places a direct video button after each
      // item's documents, including the shared consent vote where applicable.
      if (results.hasAttribute('data-video-buttons')) {
        if (!Number.isInteger(seconds)) {
          const note = meeting.notes?.[item];
          if (note) {
            const paragraph = document.createElement('p');
            paragraph.className = 'source-note agenda-video-note';
            paragraph.textContent = note;
            body.append(paragraph);
          }
          continue;
        }
        const destination = new URL(meeting.video);
        destination.searchParams.set('t', seconds + 's');
        const line = document.createElement('p');
        line.className = 'agenda-video-time';
        const link = document.createElement('a');
        link.className = 'btn small';
        link.href = destination.href;
        link.target = '_blank';
        link.rel = 'noopener';
        link.textContent = 'Watch discussion';
        link.setAttribute('aria-label', meeting.consent.includes(item)
          ? `Watch the consent vote for item ${number}`
          : `Watch discussion of item ${number}`);
        if (meeting.consent.includes(item)) link.title = 'Watch the shared consent vote';
        line.append(link);
        if (meeting.consent.includes(item)) line.append(' Shared consent vote');
        body.append(line);
        continue;
      }
      if (!Number.isInteger(seconds)) {
        const note = meeting.notes?.[item];
        if (note) {
          const paragraph = document.createElement('p');
          paragraph.className = 'source-note agenda-video-note';
          paragraph.textContent = note;
          body.append(paragraph);
        }
        continue;
      }
      const existing = [...row.querySelectorAll('a[href*="&t="], a[href*="?t="]')];
      for (const link of existing) {
        const value = new URL(link.href).searchParams.get('t');
        if (!/^\d+s?$/.test(value || '') || /\b\d+:\d{2}(?::\d{2})?\b/.test(link.textContent)) continue;
        const offset = parseInt(value, 10);
        const timestamp = [Math.floor(offset / 3600), Math.floor(offset / 60) % 60, offset % 60]
          .map((part, index) => index ? String(part).padStart(2, '0') : part).join(':');
        link.textContent += ` (${timestamp})`;
      }
      const sharedConsent = meeting.consent.includes(item);
      // Collapse only links confirmed to point to the shared consent vote.
      const sharedLinks = sharedConsent ? existing.filter(link => {
        const url = new URL(link.href);
        return url.hostname === 'www.youtube.com' &&
          url.searchParams.get('v') === new URL(meeting.video).searchParams.get('v') &&
          url.searchParams.get('t') === seconds + 's';
      }) : [];
      if (existing.length && !sharedLinks.length) continue;

      const fullRecording = [...row.querySelectorAll('a[href]')].find(link =>
        link.href === meeting.video && link.textContent.trim().startsWith('Open meeting video'));
      if (fullRecording?.parentElement.matches('p') &&
          /^Open meeting video[^\w]*(?:Item video timestamp not verified\.)?$/.test(fullRecording.parentElement.textContent.trim())) {
        fullRecording.parentElement.remove();
      }
      if (sharedConsent) {
        const section = row.closest('.agenda-section');
        if (section && !section.querySelector(':scope > .agenda-video-time')) {
          const holder = document.createElement('div');
          addLink(holder, seconds, 'Watch consent vote');
          const heading = section.querySelector(':scope > h2');
          if (heading) heading.after(holder.firstElementChild);
          else section.prepend(holder.firstElementChild);
        }
        if (section) {
          for (const link of sharedLinks) {
            const paragraph = link.parentElement;
            if (paragraph.tagName === 'P' && paragraph.textContent.trim() === link.textContent.trim()) paragraph.remove();
            else link.remove();
          }
          continue;
        }
        if (existing.length) continue;
      }
      addLink(body, seconds, 'Watch item');
    }
  }

  renderLinks();
  new MutationObserver(renderLinks).observe(results, { childList: true, subtree: true });
})();
