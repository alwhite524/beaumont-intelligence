(() => {
  const script = document.currentScript;
  if (!script || window.self !== window.top || document.querySelector('.site-back')) return;

  const main = document.querySelector('main, [role="main"]');
  if (!main) return;

  const home = new URL('index.html', script.src);
  const current = new URL(location.href);
  const meeting = current.pathname.match(/\/briefings\/(\d{4}-\d{2}-\d{2}(?:-workshop)?)(?:-sources)?\.html$/);
  const previous = document.referrer ? new URL(document.referrer) : null;
  // A viewer return is an ordinary navigation, not the parent of a meeting record.
  // Prefer the exact meeting card over browser history to avoid a briefing/viewer loop.
  const sameOrigin = previous?.origin === current.origin;
  const returnedFromViewer = sameOrigin && /\/documents\/viewer\.html$/.test(previous.pathname);
  const cameFromMeetingList = sameOrigin && /\/(?:council-intelligence|council-meeting-sources)\.html$/.test(previous.pathname);
  const useMeetingParent = meeting && (!sameOrigin || returnedFromViewer || cameFromMeetingList);
  const canGoBack = sameOrigin && !useMeetingParent
    && previous.href !== current.href && history.length > 1;
  if (!canGoBack && [home.pathname, new URL('.', home).pathname].includes(current.pathname)) return;

  const isCouncilRecord = /\/(?:briefings|transcripts)\//.test(current.pathname);
  const fallback = meeting
    ? new URL('council-intelligence.html#meeting-' + meeting[1], home)
    : isCouncilRecord ? new URL('council-intelligence.html', home) : home;
  const bar = document.createElement('div');
  bar.className = 'wrap site-back';
  const link = document.createElement('a');
  link.className = 'btn small secondary site-back-control';
  link.href = canGoBack ? previous.href : fallback.href;
  const label = canGoBack ? 'Back' : meeting ? 'Back to meeting card' : isCouncilRecord ? 'Council Intelligence' : 'Home';
  link.setAttribute('aria-label', label);
  link.title = label;
  link.innerHTML = '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5 4 10l5 5M4 10h10a5 5 0 0 1 0 10h-3"/></svg>';
  if (canGoBack) {
    link.addEventListener('click', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      history.back();
    });
  }
  bar.append(link);
  main.before(bar);
})();
