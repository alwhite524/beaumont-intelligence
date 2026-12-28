(() => {
  const search = document.getElementById('directory-search');
  const input = document.getElementById('directory-filter');
  const clear = document.getElementById('directory-clear');
  const status = document.getElementById('directory-search-status');
  const cards = [...document.querySelectorAll('.center-directory .center-card')];
  if (!search || !input || !clear || !status || !cards.length) return;

  const normalize = value => value.toLocaleLowerCase().trim().replace(/\s+/g, ' ');
  const filter = () => {
    const query = normalize(input.value);
    const terms = query ? query.split(' ') : [];
    let matches = 0;
    cards.forEach(card => {
      const area = normalize(card.querySelector('h3').textContent + ' ' + card.querySelector(':scope > p').textContent);
      let visible = 0;
      card.querySelectorAll('.center-links a').forEach(link => {
        const searchable = normalize(area + ' ' + link.textContent + ' ' + (link.dataset.search || ''));
        const show = terms.every(term => searchable.includes(term));
        link.hidden = !show;
        if (show) visible++;
      });
      card.hidden = visible === 0;
      matches += visible;
    });
    status.textContent = query
      ? `${matches} ${matches === 1 ? 'topic' : 'topics'} found${matches ? '.' : '. Try another search or clear the filter.'}`
      : 'Search topic names and descriptions, or browse the topic areas below.';
  };
  input.addEventListener('input', filter);
  clear.addEventListener('click', () => {
    input.value = '';
    filter();
    input.focus();
  });
  document.querySelectorAll('.topic-jump-links a').forEach(link => {
    link.addEventListener('click', () => {
      if (input.value) {
        input.value = '';
        filter();
      }
    });
  });
  filter();
  search.hidden = false;
})();
