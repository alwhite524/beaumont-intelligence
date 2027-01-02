(() => {
  const params = new URLSearchParams(window.location.search);

  const title = document.querySelector("#document-title");
  const summary = document.querySelector("#document-summary");
  const attachments = document.querySelector("#attachments");
  const viewerAttachments = document.querySelector("#viewer-attachments");
  const viewerBackLink = document.querySelector("#viewer-back-link");
  const briefingLink = document.querySelector("#briefing-link");
  const pdfPanel = document.querySelector(".inline-pdf-panel");
  const pdfHeading = document.querySelector("#pdf-heading");
  const pdfViewer = document.querySelector("#pdf-viewer");
  let lastOpenedDocumentId = null;
  let activeStandaloneUrl = null;
  const sourceLists = new Map();
  const returnUrl = params.get("returnUrl");
  const returnLabel = params.get("returnLabel");

  if (returnUrl) {
    viewerBackLink.href = returnUrl;
    viewerBackLink.textContent = `← ${returnLabel || "Back to previous page"}`;
  } else try {
    const previousUrl = new URL(document.referrer);
    if (previousUrl.origin === window.location.origin) {
      viewerBackLink.href = previousUrl.href;
    }
  } catch {
    viewerBackLink.href = "index.html";
  }

  const clearPdf = () => window.BIPdfReader.clear(pdfViewer);
  const renderPageImages = (images, documentTitle) => {
    clearPdf();
    images.forEach((src, index) => {
      const image = document.createElement('img');
      image.className = 'pdf-page-image'; image.src = src;
      image.alt = `${documentTitle}, page ${index + 1} of ${images.length}`;
      image.loading = index ? 'lazy' : 'eager'; pdfViewer.appendChild(image);
    });
  };
  const requestedPage = url => Math.max(1, Number.parseInt(
    new URLSearchParams(window.location.search).get("page") || new URL(url, window.location.href).hash.match(/^#page=(\d+)/i)?.[1] || "1", 10
  ) || 1);
  const renderPdf = (url, documentTitle, endPage) => {
    const source = new URL(url, window.location.href);
    source.hash = '';
    return window.BIPdfReader.open(pdfViewer, source.href, documentTitle, { startPage: requestedPage(url), endPage, zoom: true });
  };
  const renderStandaloneDocument = async (url, documentTitle, endPage) => {
    const parsed = new URL(url);
    if (!/\.docx$/i.test(parsed.pathname)) {
      renderPdf(url, documentTitle, endPage);
      return;
    }
    clearPdf();
    const status = document.createElement("p");
    status.setAttribute("role", "status");
    status.textContent = "Loading minutes…";
    pdfViewer.append(status);
    try {
      const response = await fetch("word-minutes.json");
      if (!response.ok) throw new Error("Minutes index unavailable");
      const minutes = await response.json();
      const record = minutes.find(item => new URL(item.url, window.location.href).href === parsed.href);
      if (!record?.text.trim()) throw new Error("Minutes text unavailable");
      if (activeStandaloneUrl !== url) return;
      const article = document.createElement("article");
      article.className = "word-minutes";
      const note = document.createElement("p");
      note.className = "source-note";
      note.textContent = "Text from the archived Word minutes.";
      const body = document.createElement("div");
      body.className = "word-minutes-text";
      body.textContent = record.text;
      article.append(note, body);
      pdfViewer.replaceChildren(article);
    } catch {
      if (activeStandaloneUrl === url) status.textContent = "The archived minutes text is unavailable.";
    }
  };

  const resetAttachmentFooter = () => {
    const label = document.createElement('strong');
    label.textContent = 'No Other Attachments';
    viewerAttachments.replaceChildren(label);
  };

  const renderDocument = (documentId, updateHistory = false, openPdf = false) => {
    activeStandaloneUrl = null;
    const record = documentLibrary.find(
      (item) => item.id === documentId
    );

    if (!record) {
      title.textContent = "Document not found";
      summary.textContent =
        "The requested document could not be found in the Official Source Library.";
      summary.hidden = false;

      attachments.innerHTML =
        '<p><a href="index.html">Return to the Official Source Library →</a></p>';
      briefingLink.hidden = true;
      pdfPanel.hidden = true;
      viewerAttachments.hidden = true;
      clearPdf();

      return;
    }

    if (updateHistory) {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set("id", record.id);
      window.history.pushState({ documentId: record.id }, "", nextUrl);
    }

    document.title = `${record.title} | Beaumont Intelligence`;
    title.textContent = record.title;
    summary.textContent = record.summary;
    summary.hidden = !record.summary;

    briefingLink.hidden = false;
    briefingLink.href = record.briefing;
    if (openPdf) {
      lastOpenedDocumentId = record.id;
      pdfPanel.hidden = false;
      pdfHeading.textContent = record.title;
      pdfViewer.setAttribute("aria-label", `${record.title} PDF`);
      if (record.pageImages) {
        renderPageImages(record.pageImages, record.title);
      } else {
        renderPdf(record.pdf, record.title);
      }
    } else {
      pdfPanel.hidden = true;
      clearPdf();
    }

    const documentCollection = record.meetingLabel && record.agendaItem
      ? documentLibrary.filter(item => item.meetingLabel === record.meetingLabel && item.agendaItem === record.agendaItem)
      : [record];
    const otherDocuments = documentCollection.filter(item => item.id !== record.id);
    resetAttachmentFooter();
    viewerAttachments.hidden = !openPdf;
    if (openPdf && otherDocuments.length) {
      const label = viewerAttachments.querySelector("strong");
      label.textContent = "Other Attachments";
      otherDocuments.forEach(item => {
        const link = document.createElement("a");
        link.href = `viewer.html?id=${encodeURIComponent(item.id)}`;
        link.dataset.documentId = item.id;
        link.textContent = item.title;
        viewerAttachments.append(link);
      });
    }

    attachments.innerHTML = documentCollection.length
      ? documentCollection
            .map(related => {

                const isCurrent = related.id === lastOpenedDocumentId;

                return `
                    <article class="card related-document-card"
                       data-document-card-id="${related.id}"
                       ${isCurrent ? 'aria-current="page"' : ""}>

                        <div class="meta">

                            ${related.documentType}

                        </div>

                        <h3>

                            ${related.title}

                        </h3>

                        <p>

                            ${related.summary}

                        </p>

                        <a class="text-link"
                           href="viewer.html?id=${encodeURIComponent(related.id)}"
                           data-document-id="${related.id}">View Document →</a>

                    </article>
                `;

            })

            .join("")
      : "<p>No documents available.</p>";
  };

  const agendaDocumentUrl = item => item.archiveUrl || item.officialUrl;

  // Older agendas keep their attachment lists in the item markup instead of a
  // sources.js catalog. Read that same-origin page rather than guessing which
  // packet pages belong together.
  const agendaMarkupSources = async (url) => {
    try {
      // A briefing can return to itself while identifying the corresponding
      // agenda item separately for its attachment list.
      const back = new URL(params.get("agendaUrl") || params.get("returnUrl"), window.location.href);
      if (back.origin !== window.location.origin || !/\/briefings\/\d{4}-\d{2}-\d{2}(?:-workshop)?-sources\.html$/.test(back.pathname)) return [];
      let page;
      try {
        if (window.parent !== window && window.parent.location.pathname === back.pathname) page = window.parent.document;
      } catch { /* Fall back to the local agenda page. */ }
      if (!page) {
        const response = await fetch(back.pathname);
        if (!response.ok) return [];
        page = new DOMParser().parseFromString(await response.text(), "text/html");
      }
      const groups = [...page.querySelectorAll(".agenda-record")].map((row, index) => {
        const item = row.id || `agenda-row-${index}`;
        const docs = [...row.querySelectorAll("[data-document-url], [data-document], [data-url], a[href*='viewer.html']")].flatMap(element => {
          let documentUrl = element.dataset.documentUrl || element.dataset.document || element.dataset.url;
          let documentTitle = element.dataset.title || element.dataset.documentTitle;
          if (!documentUrl && element.hasAttribute("href")) {
            const link = new URL(element.getAttribute("href"), back.href);
            documentUrl = link.searchParams.get("url");
            documentTitle ||= link.searchParams.get("title");
          }
          if (!documentUrl) return [];
          const container = element.closest(".packet-document, .agenda-document");
          documentTitle ||= container?.querySelector("strong")?.textContent || element.textContent;
          const end = Number(element.dataset.endPage);
          const start = Number(new URL(documentUrl, back.href).hash.match(/^#page=(\d+)$/i)?.[1]);
          return [{ item, title: documentTitle.trim(), archiveUrl: new URL(documentUrl, back.href).href,
            ...(Number.isInteger(end) && start > 0 && end >= start ? { packet_page_end: end } : {}) }];
        });
        return docs;
      });
      const matches = groups.filter(group => group.some(item => agendaDocumentUrl(item) === url));
      const hashItem = decodeURIComponent(back.hash.slice(1));
      const exact = matches.find(group => group[0]?.item === hashItem);
      return exact || (matches.length === 1 ? matches[0] : []);
    } catch { return []; }
  };

  const agendaSources = (url) => {
    let parsed;
    try { parsed = new URL(url); } catch { return Promise.resolve([]); }
    const catalogDate = params.get("agendaDate");
    const match = parsed.hostname === "documents.beaumontintelligence.com"
      ? parsed.pathname.match(/^\/official-documents\/(\d{4}-\d{2}-\d{2})\//)
        || (/^#page=\d+$/i.test(parsed.hash)
          ? parsed.pathname.match(/^\/records\/agenda-packets\/(\d{4}-\d{2}-\d{2})\//)
          : null)
      : null;
    const date = /^\d{4}-\d{2}-\d{2}$/.test(catalogDate || "") ? catalogDate : match?.[1];
    if (!date) return Promise.resolve([]);
    if (!sourceLists.has(date)) {
      sourceLists.set(date, new Promise(resolve => {
        const previousArrays = new Map(Object.entries(window).filter(([, value]) => Array.isArray(value)));
        const script = document.createElement("script");
        script.src = `../briefings/${date}-sources.js`;
        script.onload = () => {
          const list = Object.keys(window)
            .filter(key => /^BI_/.test(key) && Array.isArray(window[key]) && previousArrays.get(key) !== window[key])
            .map(key => window[key])
            .find(items => items.some(item => agendaDocumentUrl(item) === url));
          resolve(list || []);
        };
        script.onerror = () => resolve([]);
        document.head.append(script);
      }));
    }
    return sourceLists.get(date);
  };

  const renderStandalone = (url, suppliedTitle = null, updateHistory = false) => {
    let filename = suppliedTitle || params.get("title") || "Official document";
    try {
      const parsedUrl = new URL(url, window.location.href);
      const trustedHosts = new Set([
        "documents.beaumontintelligence.com",
        "pub-beaumont.escribemeetings.com",
        "beaumontca.gov",
        "www.beaumontca.gov",
      ]);
      const localDocument = parsedUrl.origin === window.location.origin && /\.(pdf|docx)$/i.test(parsedUrl.pathname);
      const archivedCityPacket = parsedUrl.hostname === "mccmeetings.blob.core.usgovcloudapi.net" && parsedUrl.pathname.startsWith("/beaumntca-pubu/");
      const researchPdf = /\.pdf$/i.test(parsedUrl.pathname) && (
        (parsedUrl.hostname === "bcvwd.gov" && parsedUrl.pathname.startsWith("/wp-content/uploads/")) ||
        (parsedUrl.hostname === "files-prod01.planetbids.com" && parsedUrl.pathname.startsWith("/RCTC/BMfiles/"))
      );
      if (!localDocument && (parsedUrl.protocol !== "https:" || (!trustedHosts.has(parsedUrl.hostname) && !archivedCityPacket && !researchPdf))) {
        throw new Error("Unsupported document host");
      }
      const pathName = decodeURIComponent(parsedUrl.pathname.split("/").pop() || "");
      if (!suppliedTitle && !params.get("title") && pathName && !/filestream\.ashx$/i.test(pathName)) {
        filename = pathName.replace(/\.(pdf|docx)$/i, "").replace(/[-_]+/g, " ");
      }
      url = parsedUrl.href;
    } catch {
      renderDocument();
      return;
    }

    document.title = `${filename} | Beaumont Intelligence`;
    activeStandaloneUrl = url;
    if (updateHistory) {
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set("url", url);
      nextUrl.searchParams.set("title", filename);
      nextUrl.searchParams.delete("page");
      window.history.pushState({ standaloneUrl: url }, "", nextUrl);
    }
    title.textContent = filename;
    summary.textContent = "";
    summary.hidden = true;
    briefingLink.hidden = true;
    attachments.replaceChildren();
    const actionsParagraph = document.createElement("p");
    const viewLink = document.createElement("a");
    viewLink.href = "#pdf-heading";
    viewLink.className = "text-link";
    viewLink.dataset.standaloneUrl = url;
    viewLink.dataset.documentTitle = filename;
    viewLink.textContent = "Reopen in viewer →";
    actionsParagraph.appendChild(viewLink);
    attachments.appendChild(actionsParagraph);
    resetAttachmentFooter();
    viewerAttachments.hidden = false;
    pdfPanel.hidden = false;
    pdfHeading.textContent = filename;
    pdfViewer.setAttribute("aria-label", filename);
    clearPdf();
    agendaSources(url).then(async catalog => {
      const markup = await agendaMarkupSources(url);
      const items = markup.length ? markup.map(item => {
        const known = catalog.find(entry => agendaDocumentUrl(entry) === agendaDocumentUrl(item));
        return known ? { ...known, ...item } : item;
      }) : catalog;
      if (activeStandaloneUrl !== url) return;
      const matches = items.filter(item => agendaDocumentUrl(item) === url);
      const itemKeys = new Set(matches.map(item => `${item.section || ""}\u0000${item.item || ""}`));
      const selected = itemKeys.size === 1 && matches[0]?.item ? matches[0] : null;
      const endPage = /^#page=\d+$/i.test(new URL(url).hash) ? selected?.packet_page_end : undefined;
      renderStandaloneDocument(url, filename, endPage);
      if (!selected) return;
      const otherDocuments = items.filter(item => item.item === selected.item && (markup.length || (item.section || "") === (selected.section || "")) && agendaDocumentUrl(item) !== url);
      if (!otherDocuments.length) return;
      const label = viewerAttachments.querySelector("strong");
      label.textContent = "Other Attachments";
      otherDocuments.forEach(item => {
        const link = document.createElement("a");
        const nextUrl = new URL(window.location.href);
        nextUrl.searchParams.set("url", agendaDocumentUrl(item));
        nextUrl.searchParams.set("title", item.title);
        nextUrl.searchParams.delete("page");
        link.href = nextUrl.href;
        link.dataset.switchUrl = agendaDocumentUrl(item);
        link.dataset.documentTitle = item.title;
        link.textContent = item.title;
        viewerAttachments.append(link);
      });
    });
  };

  const handleAttachmentClick = (event) => {
    const switchLink = event.target.closest("[data-switch-url]");
    if (switchLink) {
      event.preventDefault();
      renderStandalone(switchLink.dataset.switchUrl, switchLink.dataset.documentTitle, true);
      pdfPanel.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const standaloneLink = event.target.closest("[data-standalone-url]");
    if (standaloneLink) {
      event.preventDefault();
      renderStandalone(standaloneLink.dataset.standaloneUrl, standaloneLink.dataset.documentTitle);
      pdfPanel.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    const link = event.target.closest("[data-document-id]");
    if (!link) return;
    event.preventDefault();
    const documentId = link.dataset.documentId;
    const isCurrent = documentId === new URLSearchParams(window.location.search).get("id");
    renderDocument(documentId, !isCurrent, true);
    pdfPanel.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  attachments.addEventListener("click", handleAttachmentClick);
  viewerAttachments.addEventListener("click", handleAttachmentClick);

  let hostDialog;
  try {
    hostDialog = window.frameElement?.closest('dialog');
    if (hostDialog) {
      const originalDialogStyle = hostDialog.style.cssText;
      const originalFrameStyle = window.frameElement.style.cssText;
      const hiddenChildren = [];
      hostDialog.style.cssText = 'position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;border-radius:0;overflow:hidden';
      const frame = window.frameElement;
      for (const child of hostDialog.children) {
        if (child !== frame && !child.contains(frame)) {
          hiddenChildren.push({ child, hidden: child.hidden, display: child.style.display });
          child.hidden = true;
          child.style.display = 'none';
        }
      }
      frame.style.cssText = 'display:block;width:100%;height:100%;border:0';
      hostDialog.addEventListener('close', () => {
        clearPdf();
        hostDialog.style.cssText = originalDialogStyle;
        frame.style.cssText = originalFrameStyle;
        hiddenChildren.forEach(({ child, hidden, display }) => {
          child.hidden = hidden;
          child.style.display = display;
        });
      }, { once: true });
    }
  } catch { /* Standalone viewers use their own navigation. */ }
  const backToAgenda = () => {
    if (hostDialog) hostDialog.close();
    else viewerBackLink.click();
  };
  const pdfBack = document.querySelector('#pdf-back');
  if (!hostDialog && returnLabel) {
    pdfBack.setAttribute('aria-label', returnLabel);
    pdfBack.title = returnLabel;
  }
  pdfBack.addEventListener('click', backToAgenda);
  viewerBackLink.addEventListener('click', event => {
    if (!hostDialog) return;
    event.preventDefault();
    hostDialog.close();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); backToAgenda(); }
  });

  const updateAttachmentArrows = () => {
    const strip = viewerAttachments.querySelector('.viewer-attachment-strip');
    if (!strip) return;
    viewerAttachments.querySelector('[data-direction="left"]').hidden = strip.scrollLeft <= 1;
    viewerAttachments.querySelector('[data-direction="right"]').hidden = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 1;
  };
  let stripObserver;
  new MutationObserver(() => {
    if (viewerAttachments.querySelector('.viewer-attachment-strip')) return;
    stripObserver?.disconnect();
    if (!viewerAttachments.querySelector('a')) {
      if (!viewerAttachments.querySelector('strong')) {
        const label = document.createElement('strong');
        label.textContent = 'No Other Attachments';
        viewerAttachments.append(label);
      }
      return;
    }
    const strip = document.createElement('div');
    strip.className = 'viewer-attachment-strip';
    strip.append(...viewerAttachments.querySelectorAll('a'));
    const arrow = (direction, symbol) => {
      const button = document.createElement('button');
      button.type = 'button'; button.dataset.direction = direction; button.textContent = symbol;
      button.setAttribute('aria-label', 'Scroll attachments ' + direction);
      button.addEventListener('click', () => strip.scrollBy({ left: (direction === 'left' ? -1 : 1) * strip.clientWidth * 0.8, behavior: 'smooth' }));
      return button;
    };
    const row = document.createElement('div');
    row.className = 'viewer-attachment-row';
    row.append(arrow('left', '←'), strip, arrow('right', '→'));
    viewerAttachments.append(row);
    strip.addEventListener('scroll', updateAttachmentArrows, { passive: true });
    stripObserver = new ResizeObserver(updateAttachmentArrows);
    stripObserver.observe(strip);
    requestAnimationFrame(updateAttachmentArrows);
  }).observe(viewerAttachments, { childList: true });

  window.addEventListener("popstate", () => {
    const historyParams = new URLSearchParams(window.location.search);
    if (historyParams.get("url")) {
      renderStandalone(historyParams.get("url"), historyParams.get("title"));
      return;
    }
    const historyPdf = historyParams.get("pdf");
    const historyRecord = historyPdf
      ? documentLibrary.find((item) => item.pdf.endsWith(`/official-documents/${historyPdf}`))
      : null;
    renderDocument(historyParams.get("id") || historyRecord?.id, false, true);
  });

  const requestedPdf = params.get("pdf");
  const requestedUrl = params.get("url");
  const requestedRecord = requestedPdf
    ? documentLibrary.find((item) => item.pdf.endsWith(`/official-documents/${requestedPdf}`))
    : null;

  if (requestedUrl) renderStandalone(requestedUrl);
  else renderDocument(
    params.get("id") || requestedRecord?.id,
    false,
    true
  );
})();
