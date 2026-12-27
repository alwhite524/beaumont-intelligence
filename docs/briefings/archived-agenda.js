// Open existing document links in the Council agenda's viewer.
(() => {
  const dialog = document.querySelector('#viewer-dialog');
  const frame = document.querySelector('#viewer-frame');
  const title = document.querySelector('#viewer-title');
  const fallback = document.querySelector('#viewer-original');
  if (!dialog || !frame || !title) return;

  const initialItem = document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (initialItem?.matches(".agenda-record")) initialItem.open = true;

  const viewer = new URL('../documents/viewer.html', location.href);
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link || dialog.contains(link) || event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const destination = new URL(link.href);
    if (destination.origin !== viewer.origin || destination.pathname !== viewer.pathname) return;

    event.preventDefault();
    const label = link.dataset.title || link.textContent.trim();
    if (!destination.searchParams.has('title')) destination.searchParams.set('title', label);
    const date = location.pathname.split('/').pop().match(/^(\d{4}-\d{2}-\d{2})-sources\.html$/)?.[1];
    if (date && !destination.searchParams.has('agendaDate')) destination.searchParams.set('agendaDate', date);
    if (!destination.searchParams.has('returnUrl')) {
      const back = new URL(location.href);
      const row = link.closest('.agenda-record');
      if (row?.id) back.hash = row.id;
      destination.searchParams.set('returnUrl', back.href);
      destination.searchParams.set('returnLabel', 'Back to interactive agenda');
    }
    title.textContent = label;
    if (fallback) {
      fallback.href = destination.href;
      fallback.textContent = 'Open viewer in a new tab ↗';
    }
    frame.src = destination.href;
    dialog.showModal();
  });
})();

