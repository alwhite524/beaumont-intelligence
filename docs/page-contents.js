(() => {
  const menu = document.querySelector('.page-contents-sticky');
  if (!menu) return;
  const header = document.querySelector('.app-header');
  const disclosure = menu.querySelector('details');
  const summary = disclosure.querySelector('summary');
  const sections = Array.from(menu.querySelectorAll('a[href^="#"]'), link => ({
    link,
    target: document.getElementById(link.hash.slice(1)),
  })).filter(({ target }) => target);
  sections.sort((a, b) => a.target.compareDocumentPosition(b.target) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);

  function updateOffset() {
    const headerHeight = Math.ceil(header?.getBoundingClientRect().height || 0);
    document.documentElement.style.setProperty('--contents-top', `${headerHeight}px`);
  }

  function updateCurrentSection() {
    const top = menu.getBoundingClientRect().top;
    const limit = top + summary.getBoundingClientRect().height + 20;
    let current;
    for (const section of sections) {
      if (section.target.getBoundingClientRect().top > limit) break;
      current = section;
    }
    for (const section of sections) {
      if (section === current) section.link.setAttribute('aria-current', 'location');
      else section.link.removeAttribute('aria-current');
    }
    summary.textContent = current ? `On this page · ${current.link.textContent}` : 'On this page';
  }

  function revealTarget() {
    const section = sections.find(({ link }) => link.hash === window.location.hash);
    if (section?.target instanceof HTMLDetailsElement) section.target.open = true;
  }

  for (const { link, target } of sections) {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if (target instanceof HTMLDetailsElement) target.open = true;
      disclosure.open = false;
      summary.focus({ preventScroll: true });
    });
  }

  window.addEventListener('hashchange', revealTarget);
  window.addEventListener('scroll', updateCurrentSection, { passive: true });
  new ResizeObserver(() => {
    updateOffset();
    updateCurrentSection();
  }).observe(header || summary);
  revealTarget();
  updateOffset();
  updateCurrentSection();
})();
