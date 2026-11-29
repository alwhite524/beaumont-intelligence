(() => {
  const { hostname, origin, pathname } = window.location;
  if (!['beaumontintelligence.com', 'www.beaumontintelligence.com'].includes(hostname)) return;
  if (window.beaumontAnalyticsInitialized) return;
  window.beaumontAnalyticsInitialized = true;

  const measurementId = 'G-X8DNMF6SP3';
  window.dataLayer = window.dataLayer || [];
  function gtag() {
    window.dataLayer.push(arguments);
  }
  window.gtag = gtag;

  const tag = document.createElement('script');
  tag.async = true;
  tag.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`;
  document.head.append(tag);

  // Count page views by path without including searches or document-viewer parameters.
  gtag('js', new Date());
  gtag('config', measurementId, {
    page_location: origin + pathname,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
})();
