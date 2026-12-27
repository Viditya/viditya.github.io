(() => {
  const list = document.querySelector('#lab-list');
  const empty = document.querySelector('#lab-empty');
  const statusEl = document.querySelector('#lab-status');
  const toolbar = document.querySelector('#lab-toolbar');
  const searchInput = document.querySelector('#lab-search');
  const filterBtns = Array.from(document.querySelectorAll('.filter-btn'));
  const statPublished = document.querySelector('#stat-published');
  const statQueued = document.querySelector('#stat-queued');
  const statUpdated = document.querySelector('#stat-updated');

  let entries = [];
  let activeFilter = 'all';

  const sourceLabels = {
    engineering: 'Engineering note',
    task: 'Active task',
    kodekloud: 'KodeKloud',
    youtube: 'YouTube'
  };

  const safeUrl = (raw) => {
    if (!raw || typeof raw !== 'string') return null;
    if (raw.startsWith('#') || raw.startsWith('kalki.html') || raw.startsWith('learnings.html')) return raw;
    try {
      const parsed = new URL(raw, window.location.origin);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.href;
    } catch {
      return null;
    }
    return null;
  };

  const renderEntry = (entry) => {
    const li = document.createElement('li');
    li.className = 'learning-card';

    const meta = document.createElement('div');
    meta.className = 'learning-meta';
    const badge = document.createElement('span');
    const sourceKey = ['engineering', 'task', 'kodekloud', 'youtube'].includes(entry.source)
      ? entry.source
      : 'task';
    badge.className = 'badge source-' + sourceKey + (entry.status === 'queued' ? ' status-queued' : '');
    badge.textContent = entry.sourceLabel || sourceLabels[sourceKey];
    const date = document.createElement('span');
    date.className = 'learning-date';
    date.textContent = entry.date || '';
    meta.append(badge, date);

    const h3 = document.createElement('h3');
    h3.textContent = entry.title;

    const p = document.createElement('p');
    p.textContent = entry.summary;

    li.append(meta, h3, p);

    if (Array.isArray(entry.takeaways) && entry.takeaways.length > 0) {
      const ul = document.createElement('ul');
      ul.className = 'learning-takeaways';
      entry.takeaways.forEach((tip) => {
        const item = document.createElement('li');
        item.textContent = tip;
        ul.append(item);
      });
      li.append(ul);
    }

    if (Array.isArray(entry.tags) && entry.tags.length > 0) {
      const tagList = document.createElement('ul');
      tagList.className = 'tags';
      tagList.setAttribute('aria-label', 'Tags');
      entry.tags.forEach((tag) => {
        const tagItem = document.createElement('li');
        tagItem.textContent = tag;
        tagList.append(tagItem);
      });
      li.append(tagList);
    }

    const foot = document.createElement('div');
    foot.className = 'learning-footer';
    const href = safeUrl(entry.url);
    if (href) {
      const a = document.createElement('a');
      a.className = 'learning-link';
      a.href = href;
      a.textContent = (entry.linkLabel || 'Open link') + ' →';
      foot.append(a);
    }
    const st = document.createElement('span');
    st.className = 'learning-status';
    st.textContent = entry.statusLabel || (entry.status === 'queued' ? 'Study queue' : 'Published');
    foot.append(st);

    li.append(foot);
    return li;
  };

  const applyFilters = () => {
    const query = (searchInput?.value || '').trim().toLowerCase();
    const filtered = entries.filter((entry) => {
      if (activeFilter !== 'all' && entry.source !== activeFilter) return false;
      if (!query) return true;
      const hay = [
        entry.title,
        entry.summary,
        entry.sourceLabel,
        entry.statusLabel,
        ...(entry.takeaways || []),
        ...(entry.tags || [])
      ].join(' ').toLowerCase();
      return hay.includes(query);
    });

    if (filtered.length === 0) {
      list.replaceChildren();
      empty.hidden = false;
    } else {
      empty.hidden = true;
      list.replaceChildren(...filtered.map(renderEntry));
    }
    statusEl.textContent = 'Showing ' + filtered.length + ' of ' + entries.length + ' entries.';
  };

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.filter;
      filterBtns.forEach((other) => {
        other.setAttribute('aria-pressed', String(other === btn));
      });
      applyFilters();
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', applyFilters);
  }

  if (typeof fetch === 'function') {
    fetch('data/learnings.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || !Array.isArray(data.entries)) return;
        entries = data.entries;
        const publishedCount = entries.filter((e) => e.status === 'published').length;
        const queuedCount = entries.filter((e) => e.status === 'queued').length;
        if (statPublished) statPublished.textContent = String(publishedCount);
        if (statQueued) statQueued.textContent = String(queuedCount);
        if (statUpdated && data.updated) statUpdated.textContent = data.updated;
        toolbar.hidden = false;
        applyFilters();
      })
      .catch(() => {
        statusEl.textContent = 'Could not load live JSON log; showing static entries.';
      });
  }

  // Zero-backend JSON entry builder
  const entryForm = document.querySelector('#entry-form');
  const snippetWrap = document.querySelector('#snippet-wrap');
  const snippetJson = document.querySelector('#snippet-json');
  const copyBtn = document.querySelector('#copy-snippet');
  const msg = document.querySelector('#entry-status-msg');
  let latestSnippet = null;

  const slugify = (text) =>
    text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'note';

  if (entryForm) {
    entryForm.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!entryForm.reportValidity()) return;
      const fd = new FormData(entryForm);
      const source = String(fd.get('source'));
      const status = String(fd.get('status'));
      const title = String(fd.get('title')).trim();
      const summary = String(fd.get('summary')).trim();
      const takeaways = String(fd.get('takeaways') || '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      const rawUrl = String(fd.get('url') || '').trim();
      const tags = String(fd.get('tags') || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const today = new Date().toISOString().slice(0, 10);

      const obj = {
        id: slugify(title) + '-' + today,
        date: today,
        source,
        sourceLabel: sourceLabels[source] || source,
        status,
        statusLabel: status === 'queued' ? 'Study queue' : 'Published',
        title,
        summary,
        takeaways,
        tags,
        url: rawUrl || '#note-builder',
        linkLabel: rawUrl ? (source === 'youtube' ? 'Watch video' : 'Open source') : 'Draft entry'
      };
      latestSnippet = JSON.stringify(obj, null, 2);
      snippetJson.value = latestSnippet;
      snippetWrap.hidden = false;
      msg.textContent = 'JSON entry ready. Copy and add it to data/learnings.json (or paste it in chat). Nothing was saved by this website.';
      snippetJson.focus();
    });

    entryForm.addEventListener('input', (event) => {
      if (event.target === snippetJson) return;
      latestSnippet = null;
      snippetWrap.hidden = true;
      snippetJson.value = '';
      msg.textContent = '';
    });

    copyBtn.addEventListener('click', async () => {
      const current = latestSnippet;
      if (!current) return;
      try {
        await navigator.clipboard.writeText(current);
        if (latestSnippet !== current) return;
        msg.textContent = 'JSON copied. Paste it into data/learnings.json inside the entries array.';
      } catch {
        if (latestSnippet !== current) return;
        snippetJson.focus();
        snippetJson.select();
        msg.textContent = 'Automatic copy is unavailable. The JSON is selected—copy it manually.';
      }
    });

    entryForm.hidden = false;
  }
})();
