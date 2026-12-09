(() => {
  const search = document.querySelector('#agenda-search');
  const section = document.querySelector('#agenda-section');
  const rows = [...document.querySelectorAll('.agenda-record')];
  const dialog = document.querySelector('#viewer-dialog');
  const frame = document.querySelector('#viewer-frame');
  function filter() {
    const term = search.value.trim().toLowerCase();
    rows.forEach(row => {
      const heading = row.closest('.agenda-section').querySelector('h2').textContent;
      row.hidden = (section && section.value !== 'all' && section.value !== heading) ||
        !row.textContent.toLowerCase().includes(term);
      if (term && !row.hidden) row.open = true;
    });
    document.querySelectorAll('.agenda-section').forEach(section => { section.hidden = [...section.querySelectorAll('.agenda-record')].every(row => row.hidden); });
    document.querySelector('#agenda-count').textContent = `${rows.filter(row => !row.hidden).length} of ${rows.length} agenda entries shown`;
  }
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-document]');
    if (!button) return;
    const url = new URL(button.dataset.document);
    let fallback = dialog.querySelector('a');
    if (!fallback) { fallback = document.createElement('a'); fallback.textContent = 'Open official record in a new tab'; fallback.target = '_blank'; fallback.rel = 'noopener'; dialog.insertBefore(fallback, frame); }
    const source = url.hostname === 'portal.laserfiche.com' ? url.href : `../documents/viewer.html?url=${encodeURIComponent(url.href)}`;
    fallback.href = source;
    frame.src = source;
    dialog.showModal();
  });
  document.querySelector('#viewer-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => { frame.src = 'about:blank'; });
  function revealHash() {
    const row = document.getElementById(location.hash.slice(1));
    if (row?.matches('.agenda-record')) { search.value = ''; if (section) section.value = 'all'; filter(); row.open = true; row.scrollIntoView(); }
  }
  section?.addEventListener('change', filter);
  search.addEventListener('input', filter);
  window.addEventListener('hashchange', revealHash);
  filter(); revealHash();
})();
