(() => {
  const items = window.BI_ARCHIVED_MEETING_SOURCES;
  const date = location.pathname.split('/').pop().slice(0, 10);
  const search = document.querySelector('#source-search');
  const filter = document.querySelector('#source-section');
  const results = document.querySelector('#source-results');
  const count = document.querySelector('#source-count');
  const dialog = document.querySelector('#viewer-dialog');
  const frame = document.querySelector('#viewer-frame');
  const viewerTitle = document.querySelector('#viewer-title');
  const sections = ['Public Hearing', 'Action', 'Consent', 'Reports'];
  const escape = value => String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);

  function render() {
    const query = search.value.trim().toLowerCase();
    const matchingItems = new Set(items.filter(doc =>
      `${doc.item} ${doc.itemTitle} ${doc.title}`.toLowerCase().includes(query)
    ).map(doc => doc.item));
    const shown = items.filter(doc => matchingItems.has(doc.item) &&
      (filter.value === 'all' || doc.section === filter.value));
    count.textContent = `Showing ${shown.length} of ${items.length} supporting documents`;
    results.innerHTML = sections.map(section => {
      const groups = new Map();
      for (const doc of shown.filter(doc => doc.section === section)) {
        if (!groups.has(doc.item)) groups.set(doc.item, []);
        groups.get(doc.item).push(doc);
      }
      if (!groups.size) return '';

      const cards = [...groups].map(([item, docs]) => {
        const documents = docs.map(doc => `<li class="packet-document">
          <strong>${escape(doc.title)}</strong>
          <button class="btn small" type="button" data-document="${items.indexOf(doc)}">View document</button>
        </li>`).join('');
        return `<details class="agenda-record"${query ? ' open' : ''}>
          <summary><span class="agenda-number">${escape(item)}</span><strong>${escape(docs[0].itemTitle)}</strong></summary>
          <ul class="agenda-documents">${documents}</ul>
        </details>`;
      }).join('');
      return `<section class="agenda-section"><h2>${section === 'Reports' ? section : section + ' calendar'}</h2>${cards}</section>`;
    }).join('') || '<p class="empty">No agenda documents match.</p>';
  }

  results.addEventListener('click', event => {
    const button = event.target.closest('[data-document]');
    if (!button) return;
    const doc = items[Number(button.dataset.document)];
    viewerTitle.textContent = doc.title;
    const query = new URLSearchParams({
      url: doc.archiveUrl,
      title: doc.title,
      agendaDate: date,
      returnUrl: location.href,
      returnLabel: 'Back to interactive agenda',
    });
    frame.src = `../documents/viewer.html?${query}`;
    dialog.showModal();
  });
  document.querySelector('#viewer-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => { frame.src = 'about:blank'; });
  search.addEventListener('input', render);
  filter.addEventListener('change', render);
  render();
})();
