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
      if (!Number.isInteger(seconds) || row.querySelector('.agenda-video-time, a[href*="&t="], a[href*="?t="]')) continue;

      const fullRecording = [...row.querySelectorAll('a[href]')].find(link =>
        link.href === meeting.video && link.textContent.trim().startsWith('Open meeting video'));
      if (fullRecording?.parentElement.matches('p') &&
          /^Open meeting video[^\w]*(?:Item video timestamp not verified\.)?$/.test(fullRecording.parentElement.textContent.trim())) {
        fullRecording.parentElement.remove();
      }
      if (meeting.consent.includes(item)) {
        const section = row.closest('.agenda-section');
        if (section && !section.querySelector(':scope > .agenda-video-time')) {
          const holder = document.createElement('div');
          addLink(holder, seconds, 'Watch consent vote');
          const heading = section.querySelector(':scope > h2');
          if (heading) heading.after(holder.firstElementChild);
          else section.prepend(holder.firstElementChild);
          continue;
        }
        if (section) continue;
      }
      addLink(row.querySelector('.agenda-body, .agenda-document-list, .agenda-documents') || row,
        seconds, 'Watch item');
    }
  }

  renderLinks();
  new MutationObserver(renderLinks).observe(results, { childList: true, subtree: true });
})();
