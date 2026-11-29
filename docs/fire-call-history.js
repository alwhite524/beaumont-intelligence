(() => {
  const table = document.getElementById('call-records');
  const year = document.getElementById('call-year');
  const station = document.getElementById('call-station');
  const order = document.getElementById('call-order');
  const status = document.getElementById('call-results');
  const rows = Array.from(table.rows);
  const byYear = (a, b) => Number(a.dataset.year) - Number(b.dataset.year);
  const byStation = (a, b) => a.cells[1].textContent.localeCompare(
    b.cells[1].textContent, undefined, { numeric: true }
  );

  function updateRecords() {
    const compare = {
      newest: (a, b) => byYear(b, a),
      oldest: byYear,
      station: (a, b) => byStation(a, b) || byYear(b, a),
    }[order.value];
    const sorted = [...rows].sort(compare);
    let count = 0;
    for (const row of sorted) {
      const matchesYear = !year.value || row.dataset.year === year.value;
      const matchesStation = !station.value || row.dataset.station === station.value;
      row.hidden = !(matchesYear && matchesStation);
      count += Number(!row.hidden);
    }
    table.append(...sorted);
    status.textContent = count
      ? `Showing ${count} of ${rows.length} records.`
      : 'No published records in this table match the selected year and station.';
  }

  for (const filter of [year, station, order]) {
    filter.addEventListener('change', updateRecords);
  }
  const requestedStation = new URLSearchParams(window.location.search).get('station');
  if ([...station.options].some(option => option.value === requestedStation)) {
    station.value = requestedStation;
  }
  document.getElementById('call-filters').hidden = false;
  updateRecords();

  const canvas = document.getElementById('call-chart');
  const context = canvas.getContext('2d');
  if (!context) return;

  const points = rows
    .filter(row => row.dataset.station === 'city' && row.dataset.period === 'Fiscal year')
    .sort(byYear)
    .map(row => ({
      year: row.dataset.year,
      calls: Number(row.cells[3].textContent.replaceAll(',', '')),
    }));

  function drawChart() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const left = 47;
    const right = width - 23;
    const top = 24;
    const bottom = height - 32;
    const max = Math.ceil(Math.max(...points.map(point => point.calls)) / 2000) * 2000;
    const x = index => left + index * (right - left) / (points.length - 1);
    const y = calls => bottom - calls * (bottom - top) / max;

    context.font = '12px system-ui, sans-serif';
    context.textBaseline = 'middle';
    context.textAlign = 'right';
    for (let tick = 0; tick <= max; tick += 2000) {
      context.beginPath();
      context.strokeStyle = '#cbd5e1';
      context.lineWidth = 1;
      context.moveTo(left, y(tick));
      context.lineTo(right, y(tick));
      context.stroke();
      context.fillStyle = '#475569';
      context.fillText(tick.toLocaleString('en-US'), left - 8, y(tick));
    }

    context.beginPath();
    points.forEach((point, index) => {
      const draw = index === 0 ? 'moveTo' : 'lineTo';
      context[draw](x(index), y(point.calls));
    });
    context.strokeStyle = '#124b86';
    context.lineWidth = 3;
    context.stroke();

    context.textAlign = 'center';
    points.forEach((point, index) => {
      context.beginPath();
      context.arc(x(index), y(point.calls), 4, 0, Math.PI * 2);
      context.fillStyle = '#124b86';
      context.fill();
      context.fillText(point.calls.toLocaleString('en-US'), x(index), y(point.calls) - 13);
      context.fillStyle = '#475569';
      context.fillText(point.year, x(index), bottom + 18);
    });
  }

  document.getElementById('call-trend').hidden = false;
  drawChart();
  window.addEventListener('resize', drawChart);
})();
