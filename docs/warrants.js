(() => {
  const topics = {
    'mesa-lift-station': ['Mesa Lift Station WW-11', /\bww\s*11\b|\bmesa lift station\b/i],
    'cherry-festival': ['Cherry Festival', /cherr(?:y|ies)\s+(?:festival|of the pass)/i],
    'public-safety': ['Public safety', /\b(?:public safety|police|cal\s*fire|fire (?:dept|department|protection|station|truck|engine|services)|school resource officer|emergency management)\b/i, ['2050', '2090', '2100']],
    'police': ['Police', /\b(?:police|school resource officer)\b/i, ['2050', '2090']],
    'new-police-station': ['New Police Station', /\b(?:new police station|police station phase [1i]|new police headquarters)\b/i],
    'animal-control': ['Animal Control', /\b(?:animal control|animal shelter|animal services)\b/i, ['2000']],
    'stewart-park': ['Stewart Park', /\bstewart park\b/i],
    'downtown-revitalization': ['Downtown Revitalization', /\b(?:downtown revitalization|downtown design|downtown facade|downtown business grant)\b/i],
    'pennsylvania-grade-separation': ['Pennsylvania Avenue Grade Separation', /\b(?:pennsylvania (?:ave(?:nue)?\.? )?grade sep|pennsylvania (?:ave(?:nue)?\.? )?railroad)/i],
    'potrero-interchange': ['Potrero Interchange', /\bpotrero\b/i],
    'land-policy': ['Land Policy', /\b(?:land use policy|land use mitigation|general plan update|zoning code update)\b/i],
    'fire-station-106': ['Fire Station 106', /\b(?:fire station (?:no\.? )?106|third fire station)\b/i],
  };

  const form = document.querySelector('#warrant-filters');
  const {q, meeting, topic, dept, min, sort} = form.elements;
  const status = document.querySelector('#warrant-status');
  const reports = document.querySelector('#warrant-sources');
  const table = document.querySelector('#warrant-table');
  const tbody = table.querySelector('tbody');
  const more = document.querySelector('#warrant-more');
  const latest = document.querySelector('#warrant-latest');
  const dateLabel = new Intl.DateTimeFormat('en-US', {dateStyle: 'medium', timeZone: 'UTC'});
  const currency = new Intl.NumberFormat('en-US', {style: 'currency', currency: 'USD'});
  const formatDate = date => dateLabel.format(new Date(date + 'T00:00:00Z'));
  const normalized = value => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const defaultSort = sort.value;

  function viewer(source, page) {
    const params = new URLSearchParams({url: source.url, title: `Warrants · ${formatDate(source.meeting)}`});
    if (page || source.startPage) params.set('page', page || source.startPage);
    return 'documents/viewer.html?' + params;
  }

  function link(href, label) {
    const element = document.createElement('a');
    element.href = href;
    element.textContent = label;
    return element;
  }

  function matchesTopic(row, rule) {
    return Boolean(rule && (rule[1].test(row.search) || rule[2]?.includes(row.code)));
  }

  function renderRows(rows) {
    const fragment = document.createDocumentFragment();
    for (const row of rows) {
      const tr = document.createElement('tr');
      for (const value of [row.item, row.vendor || '—', row.department || '—', row.account || '—', currency.format(row.cents / 100), formatDate(row.source.meeting)]) {
        tr.insertCell().textContent = value;
      }
      if (row.check) {
        const check = document.createElement('small');
        check.textContent = [row.check, row.date && formatDate(row.date)].filter(Boolean).join(' · ');
        tr.cells[1].append(check);
      }
      tr.insertCell().append(link(viewer(row.source, row.page), `PDF p. ${row.page}`));
      fragment.append(tr);
    }
    tbody.append(fragment);
  }

  fetch('warrants-data.json')
    .then(response => {
      if (!response.ok) throw new Error('Warrant data unavailable');
      return response.json();
    })
    .then(({sources, departments, withoutWarrants, rows}) => {
      const dates = [...new Set(sources.map(source => source.meeting))].sort().reverse();
      const latestDate = dates[0];
      const params = new URLSearchParams(location.search);
      const requested = params.get('meeting');
      const meetingOptions = new Set([...dates, ...withoutWarrants]);
      if (/^\d{4}-\d{2}-\d{2}$/.test(requested ?? '') && Number.isFinite(Date.parse(requested))) {
        meetingOptions.add(requested);
      }
      for (const date of [...meetingOptions].sort().reverse()) {
        meeting.add(new Option(formatDate(date), date));
      }
      for (const [key, [label]] of Object.entries(topics)) topic.add(new Option(label, key));
      const items = rows.map(([source, item, vendor, account, cents, date, check, page, detail]) => {
        const code = account.split('-')[1] || '';
        const department = departments[code] || code;
        return {source: sources[source], item, vendor, account, code, department, cents, date, check, page,
          search: normalized([item, vendor, detail, account, department, check].join(' '))};
      });
      const departmentOptions = new Map(items.filter(row => row.code).map(row => [row.code, row.department]));
      for (const [code, name] of [...departmentOptions].sort(([a], [b]) => a.localeCompare(b))) {
        dept.add(new Option(name, code));
      }
      for (const control of [q, meeting, topic, dept, min, sort]) {
        const value = params.get(control.name);
        if (value !== null && (control.tagName !== 'SELECT' || Array.from(control.options).some(option => option.value === value))) {
          control.value = value;
        }
      }
      const newest = link(`warrants.html?meeting=${latestDate}#warrant-items`, `View warrants for ${formatDate(latestDate)}`);
      latest.replaceChildren('Most recent meeting with archived warrant reports. ', newest);
      let filtered = [];
      let shown = 0;

      function showMore() {
        renderRows(filtered.slice(shown, shown + 100));
        shown += 100;
        more.hidden = shown >= filtered.length;
      }

      function update() {
        const query = normalized(q.value);
        const terms = query.split(' ').filter(Boolean);
        const searchedTopic = query && Object.values(topics).find(([label]) => normalized(label) === query);
        const topicRule = topics[topic.value];
        const minimum = min.value === '' ? -Infinity : Math.round(Number(min.value) * 100);
        const selectedSources = sources.filter(source => !meeting.value || source.meeting === meeting.value);
        filtered = items.filter(row =>
          (!meeting.value || row.source.meeting === meeting.value) &&
          (!topicRule || matchesTopic(row, topicRule)) &&
          (!dept.value || row.code === dept.value) &&
          row.cents >= minimum && (terms.every(term => row.search.includes(term)) || matchesTopic(row, searchedTopic))
        );
        const newestFirst = (a, b) => b.source.meeting.localeCompare(a.source.meeting) || b.date.localeCompare(a.date);
        const order = {
          'amount-desc': (a, b) => b.cents - a.cents,
          'amount-asc': (a, b) => a.cents - b.cents,
          'meeting-desc': newestFirst,
          vendor: (a, b) => a.vendor.localeCompare(b.vendor),
          item: (a, b) => a.item.localeCompare(b.item),
        };
        filtered.sort((a, b) => order[sort.value](a, b) || newestFirst(a, b));

        const official = reports.querySelector('ul');
        official.replaceChildren();
        reports.hidden = !meeting.value || !selectedSources.length;
        if (!reports.hidden) {
          for (const source of selectedSources) {
            const li = document.createElement('li');
            li.append(link(viewer(source), source.name.replace(/^g-1-/, '').replaceAll('-', ' ')));
            if (!source.rows) li.append(' · PDF only');
            official.append(li);
          }
        }

        if (!selectedSources.length) {
          status.textContent = withoutWarrants.includes(meeting.value)
            ? 'The published agenda packet for this meeting contains no warrant item.'
            : 'No warrant reports are indexed for this meeting.';
          status.append(' ', newest.cloneNode(true));
        } else {
          const total = filtered.reduce((sum, row) => sum + row.cents, 0);
          status.textContent = filtered.length
            ? topic.value === 'mesa-lift-station'
              ? `${filtered.length.toLocaleString()} matching line items · amounts are research leads, not a payment total`
              : `${filtered.length.toLocaleString()} matching line items · ${currency.format(total / 100)} indexed total`
            : 'No indexed line items match these filters.';
        }
        table.hidden = !filtered.length;
        shown = 0;
        tbody.replaceChildren();
        showMore();
      }

      form.addEventListener('submit', event => event.preventDefault());
      form.addEventListener('input', () => {
        const next = new URLSearchParams();
        for (const control of [q, meeting, topic, dept, min, sort]) {
          if (control.value && (control !== sort || control.value !== defaultSort)) next.set(control.name, control.value);
        }
        const query = next.toString();
        history.replaceState(null, '', location.pathname + (query ? '?' + query : '') + location.hash);
        update();
      });
      more.addEventListener('click', showMore);
      update();
    })
    .catch(error => {
      console.error(error);
      latest.textContent = 'Warrant data is temporarily unavailable.';
      status.append('Open ', link('council-intelligence.html', 'Council meeting records'), ' to review the original packets.');
    });
})();
