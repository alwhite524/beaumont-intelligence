/* Shared PDF reader with continuous, bounded-memory page rendering. */
(() => {
  let library;
  const sessions = new WeakMap();
  function clear(container) {
    const session = sessions.get(container);
    if (session) {
      session.closed = true;
      session.observer?.disconnect();
      if (session.updateCounter) container.removeEventListener('scroll', session.updateCounter);
      session.task?.destroy().catch(() => {});
      sessions.delete(container);
    }
    container.replaceChildren();
    container.removeAttribute('aria-busy');
  }
  async function open(container, url, title, options = {}) {
    clear(container);
    const session = { closed: false };
    sessions.set(container, session);
    const controls = document.createElement('div');
    controls.className = 'pdf-reader-controls';
    const readerTitle = document.createElement('span');
    readerTitle.className = 'pdf-reader-title';
    readerTitle.textContent = title;
    const pageCounter = document.createElement('span');
    pageCounter.className = 'pdf-reader-counter';
    pageCounter.setAttribute('aria-live', 'polite');
    pageCounter.textContent = 'Loading…';
    const original = document.createElement('a');
    original.href = options.startPage > 1 ? `${url}#page=${options.startPage}` : url;
    original.target = '_blank';
    original.rel = 'noopener';
    original.textContent = 'Open PDF in a new tab ↗';
    original.hidden = true;
    const archived = !/^[a-z][a-z\d+.-]*:/i.test(url) ||
      /^https:\/\/documents\.beaumontintelligence\.com\//i.test(url) ||
      url.startsWith(`${window.location?.origin}/`);
    controls.append(readerTitle, pageCounter);
    let zoom = 1;
    let zoomRevision = 0;
    let zoomControls = null;
    let zoomHint = null;
    let applyZoom = () => {};
    if (options.zoom) {
      const zoomOut = document.createElement('button');
      zoomOut.type = 'button';
      zoomOut.textContent = '−';
      zoomOut.setAttribute('aria-label', 'Zoom out');
      const zoomLabel = document.createElement('span');
      zoomLabel.className = 'pdf-reader-zoom-label';
      zoomLabel.setAttribute('aria-live', 'polite');
      const zoomIn = document.createElement('button');
      zoomIn.type = 'button';
      zoomIn.textContent = '+';
      zoomIn.setAttribute('aria-label', 'Zoom in');
      const fit = document.createElement('button');
      fit.type = 'button';
      fit.textContent = 'Fit';
      fit.setAttribute('aria-label', 'Fit page to screen');
      const changeZoom = value => {
        zoom = Math.max(1, Math.min(3, value));
        zoomLabel.textContent = `${Math.round(zoom * 100)}%`;
        zoomOut.disabled = zoom === 1;
        zoomIn.disabled = zoom === 3;
        fit.disabled = zoom === 1;
        if (zoomHint) zoomHint.hidden = zoom === 1;
        applyZoom();
      };
      zoomOut.addEventListener('click', () => changeZoom(zoom - 0.5));
      zoomIn.addEventListener('click', () => changeZoom(zoom + 0.5));
      fit.addEventListener('click', () => changeZoom(1));
      zoomControls = document.createElement('span');
      zoomControls.className = 'pdf-reader-zoom';
      zoomControls.hidden = true;
      zoomControls.append(zoomOut, zoomLabel, zoomIn, fit);
      controls.append(zoomControls);
      zoomHint = document.createElement('p');
      zoomHint.className = 'pdf-reader-zoom-hint';
      zoomHint.textContent = 'Scroll or swipe sideways to move across the enlarged page.';
      changeZoom(1);
    }
    if (!archived) controls.append(original);
    const status = document.createElement('p');
    status.className = 'pdf-reader-status';
    status.setAttribute('role', 'status');
    status.textContent = 'Loading document…';
    const pages = document.createElement('div');
    pages.className = 'pdf-reader-pages';
    if (options.zoom) {
      pages.setAttribute('role', 'region');
      pages.setAttribute('aria-label', 'Document pages; scroll sideways when enlarged');
      pages.tabIndex = 0;
    }
    container.append(controls);
    if (zoomHint) container.append(zoomHint);
    container.append(status, pages);
    container.setAttribute('aria-busy', 'true');
    const fail = error => {
      if (session.closed) return;
      status.textContent = archived
        ? 'The archived PDF could not be displayed. Reload this page to try again.'
        : 'Inline viewing is unavailable. Use “Open PDF in a new tab” to open the source.';
      if (!archived) original.hidden = false;
      status.hidden = false;
      pageCounter.textContent = 'Unavailable';
      container.removeAttribute('aria-busy');
      console.error('Unable to display PDF', error?.name, error?.message, error?.details);
    };
    try {
      if (!library) library = import('https://cdn.jsdelivr.net/npm/pdfjs-dist@6.2.108/legacy/build/pdf.min.mjs')
        .then(lib => { lib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.2.108/legacy/build/pdf.worker.min.mjs'; return lib; })
        .catch(error => { library = null; throw error; });
      const lib = await library;
      if (session.closed) return;
      const useRanges = archived && /\/records\/agenda-packets\/|\/official-documents\/\d{4}\/\d{4}-council-minutes\.pdf(?:[?#]|$)/i.test(url);
      const documentOptions = source => ({
        url: source,
        wasmUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.2.108/wasm/',
        disableStream: useRanges,
        disableAutoFetch: useRanges,
      });
      // Page-preserving segments keep large packets responsive while callers
      // and attachment links retain the original packet page numbers.
      const packetMatch = url.match(/^https:\/\/documents\.beaumontintelligence\.com\/records\/agenda-packets\/(2022-10-(?:04|18))\/\1-city-council-agenda-packet\.pdf$/i)
        || (/^https:\/\/documents\.beaumontintelligence\.com\/records\/agenda-packets\/2021-intake\/2021-08-17-agenda-packet\.pdf(?:\?[^#]*)?$/i.test(url) ? [url, '2021-08-17'] : null);
      const pageCounts = { '2021-08-17': 1534, '2022-10-04': 853, '2022-10-18': 3795 };
      let pdf;
      if (packetMatch) {
        const date = packetMatch[1];
        const pageCount = pageCounts[date];
        const directory = `https://documents.beaumontintelligence.com/records/agenda-packets/${date}/viewer-segments/`;
        const segments = Array.from({ length: Math.ceil(pageCount / 100) }, (_, index) => {
          const start = index * 100 + 1;
          const end = Math.min(start + 99, pageCount);
          const filename = `pages-${String(start).padStart(4, '0')}-${String(end).padStart(4, '0')}.pdf`;
          return [start, end, filename];
        });
        const pending = new Map();
        const tasks = [];
        session.task = { destroy: async () => { await Promise.allSettled(tasks.map(task => task.destroy())); } };
        pdf = {
          numPages: pageCount,
          async getPage(number) {
            const segment = segments.find(([start, end]) => number >= start && number <= end);
            if (!segment) throw new RangeError('Page is outside the packet');
            const [start, , filename] = segment;
            if (!pending.has(filename)) {
              const task = lib.getDocument(documentOptions(directory + filename));
              tasks.push(task);
              pending.set(filename, task.promise);
            }
            const part = await pending.get(filename);
            return part.getPage(number - start + 1);
          },
        };
      } else {
        session.task = lib.getDocument(documentOptions(url));
        pdf = await session.task.promise;
      }
      if (session.closed) return;
      const first = Math.max(1, Math.min(options.startPage || 1, pdf.numPages));
      const last = Math.max(first, Math.min(options.endPage || pdf.numPages, pdf.numPages));
      const firstPage = await pdf.getPage(first);
      const base = firstPage.getViewport({ scale: 1 });
      const slots = [];
      for (let number = first; number <= last; number++) {
        const slot = document.createElement('div');
        slot.className = 'pdf-reader-page';
        slot.style.aspectRatio = base.width + ' / ' + base.height;
        slot.dataset.page = number;
        slot.setAttribute('aria-label', title + ', page ' + number + ' of ' + pdf.numPages);
        pages.append(slot);
        slots.push(slot);
      }
      pageCounter.textContent = 'Page ' + first + ' of ' + pdf.numPages;
      const updateCounter = () => {
        if (session.closed) return;
        const visibleTop = container.getBoundingClientRect().top + controls.offsetHeight;
        let current = slots[0];
        for (const slot of slots) {
          if (slot.getBoundingClientRect().top <= visibleTop + 32) current = slot;
          else break;
        }
        pageCounter.textContent = 'Page ' + current.dataset.page + ' of ' + pdf.numPages;
      };
      container.addEventListener('scroll', updateCounter, { passive: true });
      session.updateCounter = updateCounter;
      const shouldRender = slot => !session.closed && slot.isConnected &&
        (slot === slots[0] || Boolean(slot.dataset.visible));
      const render = async slot => {
        if (!shouldRender(slot) || slot.firstChild) return;
        const revision = zoomRevision;
        const page = slot === slots[0] ? firstPage : await pdf.getPage(Number(slot.dataset.page));
        if (!shouldRender(slot)) { page.cleanup(); return; }
        const baseViewport = page.getViewport({ scale: 1 });
        const width = Math.max(1, Math.min(container.clientWidth - 24, 1200) * zoom);
        const scale = Math.min(width / baseViewport.width * Math.min(window.devicePixelRatio || 1, 2), Math.sqrt(6000000 / (baseViewport.width * baseViewport.height)));
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.className = 'pdf-page-canvas';
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', title + ', page ' + slot.dataset.page + ' of ' + pdf.numPages);
        try {
          await page.render({ canvas, viewport }).promise;
          if (revision === zoomRevision && shouldRender(slot)) slot.append(canvas);
        } finally {
          page.cleanup();
          if (!canvas.isConnected) canvas.width = canvas.height = 0;
        }
      };
      let queue = Promise.resolve();
      applyZoom = () => {
        zoomRevision++;
        pages.classList.toggle('is-zoomed', zoom > 1);
        const width = Math.max(1, Math.min(container.clientWidth - 24, 1200) * zoom);
        for (const slot of slots) {
          slot.style.width = zoom > 1 ? `${width}px` : '';
          const canvas = slot.querySelector('canvas');
          if (canvas) { canvas.width = canvas.height = 0; canvas.remove(); }
        }
        if (zoom === 1) pages.scrollLeft = 0;
        for (const slot of slots) if (shouldRender(slot)) queue = queue.then(() => render(slot)).catch(fail);
      };
      // Paint the requested page even if visibility callbacks are delayed in an iframe.
      await render(slots[0]);
      if (session.closed) return;
      status.hidden = true;
      if (zoomControls) zoomControls.hidden = false;
      container.removeAttribute('aria-busy');

      session.observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          const slot = entry.target;
          if (entry.isIntersecting) {
            slot.dataset.visible = 'true';
            queue = queue.then(() => render(slot)).catch(fail);
          } else {
            delete slot.dataset.visible;
            const canvas = slot.querySelector('canvas');
            if (canvas) { canvas.width = canvas.height = 0; canvas.remove(); }
          }
        }
      }, { root: container, rootMargin: '600px 0px' });
      slots.slice(1).forEach(slot => session.observer.observe(slot));
    } catch (error) { fail(error); }
  }
  window.BIPdfReader = { open, clear };
})();
