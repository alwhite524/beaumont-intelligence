(() => {
  const script = document.currentScript;
  if (!script || window.self !== window.top || document.querySelector('.site-back')) return;

  const main = document.querySelector('main, [role="main"]');
  if (!main) return;

  const home = new URL('index.html', script.src);
  const current = new URL(location.href);
  if (/\/briefings\/[^/]+-sources\.html$/.test(current.pathname)) return;
  const previous = document.referrer ? new URL(document.referrer) : null;
  const canGoBack = previous?.origin === current.origin
    && previous.href !== current.href && history.length > 1;
  if (!canGoBack && [home.pathname, new URL('.', home).pathname].includes(current.pathname)) return;

  const isCouncilRecord = /\/(?:briefings|transcripts)\//.test(current.pathname);
  const fallback = isCouncilRecord ? new URL('council-intelligence.html', home) : home;
  const bar = document.createElement('div');
  bar.className = 'wrap site-back';
  const link = document.createElement('a');
  link.className = 'btn small secondary';
  link.href = canGoBack ? previous.href : fallback.href;
  link.textContent = canGoBack ? '← Back' : isCouncilRecord ? '← Council Intelligence' : '← Home';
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
