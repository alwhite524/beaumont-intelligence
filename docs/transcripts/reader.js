(async () => {
  const date = new URLSearchParams(location.search).get('date');
  const note = document.querySelector('#transcript-note');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) { note.textContent = 'Select a meeting from the meeting-source catalog.'; return; }
  try {
    const specialFiles = {
      '2021-01-19': '2021-01-19-city-council-partial-transcript.txt',
      '2023-05-30': '2023-05-30-city-council-workshop-transcript.txt'
    };
    const response = await fetch(specialFiles[date] || `${date}-city-council-transcript.txt`);
    if (!response.ok) throw new Error('Transcript unavailable');
    const text = (await response.text()).replace(/\r\n?/g, '\n');
    if (date === '2023-11-07' && text.includes('-YLkMmozf08')) {
      note.textContent = 'This recording is the December 5 meeting. The November 7 meeting transcript has not been collected. ';
      const meeting = document.createElement('a');
      meeting.href = 'reader.html?date=2023-12-05';
      meeting.textContent = 'Open the December 5 meeting transcript';
      note.append(meeting);
      return;
    }
    // The supplied recording is mislabeled December 5, but its opening and the
    // official minutes identify the December 7 Traffic Relief Plan workshop.
    if (date === '2023-12-05' && text.includes('KsCZYXTeb_A') && text.includes('December 7th')) {
      note.textContent = 'This recording is the December 7 workshop. The December 5 meeting transcript has not been collected. ';
      const workshop = document.createElement('a');
      workshop.href = 'reader.html?date=2023-12-07';
      workshop.textContent = 'Open the December 7 workshop transcript';
      note.append(workshop);
      return;
    }
    const video = text.match(/https:\/\/www\.youtube\.com\/watch\?v=[\w-]+/)?.[0];
    document.querySelector('#transcript-title').textContent = `${date} Council transcript`;
    const meeting = window.BI_COUNCIL_MEETING_SOURCES?.find(record => record.date === date);
    if (meeting?.interactiveAgenda) {
      document.querySelector('#agenda-link').href = `../${meeting.interactiveAgenda}`;
      document.querySelector('#agenda-link').textContent = 'Back to interactive agenda';
    }
    note.textContent = text.split(/\n(?=\(\d+:)/)[0];
    if (specialFiles[date]) note.prepend(date === '2021-01-19' ? 'Partial supplied transcript; coverage has not been verified as complete. Verify names, numbers and decisions against the recording and official records.\n\n' : 'Supplied workshop transcript; verify names, numbers and decisions against the recording and official records.\n\n');
    if (['2020-12-07', '2020-12-15', '2024-10-15', '2024-11-19', '2024-12-17'].includes(date)) note.prepend('Supplied automatic-caption transcript; verify names, numbers and decisions against the recording and official records.\n\n');
    if (date === '2022-01-04') note.prepend('Automatic-caption transcript; verify names, numbers and decisions against the recording and official records.\n\n');
    if (/\[Transcript truncated\]/i.test(text)) {
      note.append('\n\nThis transcript is incomplete: captions end before the recording finishes. Use the full video for the remaining meeting.');
    }
    const rows = [];
    for (const line of text.split('\n')) {
      const match = line.match(/^\(((?:(\d+):)?(\d+):(\d{2}))\)\s*(.*)$/);
      if (!match) continue;
      const [, timestamp, hours, minutes, seconds, content] = match;
      const row = document.createElement('div'); row.className = 'transcript-line';
      const link = document.createElement(video ? 'a' : 'span'); link.textContent = timestamp;
      if (video) { link.href = `${video}&t=${Number(hours || 0)*3600+Number(minutes)*60+Number(seconds)}s`; link.target = '_blank'; link.rel = 'noopener'; }
      const paragraph = document.createElement('p'); paragraph.textContent = content;
      row.append(link, paragraph); rows.push(row);
    }
    document.querySelector('#transcript-lines').append(...rows);
    function filter() { const q = document.querySelector('#transcript-search').value.toLowerCase().trim(); rows.forEach(row => row.hidden = !row.textContent.toLowerCase().includes(q)); document.querySelector('#transcript-count').textContent = `${rows.filter(row => !row.hidden).length} of ${rows.length} transcript lines`; }
    document.querySelector('#transcript-search').addEventListener('input', filter); filter();
  } catch { note.textContent = 'The transcript could not be loaded. Return to the meeting sources to check availability.'; }
})();
