(() => {
  const form = document.querySelector('#brief');
  const preview = document.querySelector('#brief-preview');
  const text = document.querySelector('#prepared-brief');
  const draft = document.querySelector('#draft-link');
  const status = document.querySelector('#brief-status');
  let prepared = null;

  if (form) {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const fields = new FormData(form);
      const subject = 'Architecture inquiry — ' + fields.get('focus');
      const body = [
        'Name: ' + fields.get('name'),
        'Reply email: ' + fields.get('email'),
        'Focus: ' + fields.get('focus'),
        'Project reference: ' + (fields.get('project').trim() || 'General inquiry'),
        '',
        'Current system and constraint:',
        fields.get('challenge'),
        '',
        'Desired outcome:',
        fields.get('outcome')
      ].join('\r\n');
      prepared = { text: 'Subject: ' + subject + '\r\n\r\n' + body };
      text.value = prepared.text;
      draft.href = 'mailto:viditya.tyagi@gmail.com?subject=' +
        encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
      preview.hidden = false;
      status.textContent = 'Your brief is ready. Copy it or open an email draft. Nothing has been sent or saved by this website.';
      text.focus();
    });

    const clearPrepared = () => {
      prepared = null;
      preview.hidden = true;
      text.value = '';
      draft.removeAttribute('href');
      status.textContent = '';
    };

    form.addEventListener('input', (event) => {
      if (event.target !== text) clearPrepared();
    });

    document.querySelectorAll('.project-inquiry').forEach((link) => {
      link.addEventListener('click', () => {
        document.querySelector('#project').value = link.dataset.project;
        document.querySelector('#focus').value = link.dataset.focus;
        clearPrepared();
      });
    });

    document.querySelector('#copy-brief').addEventListener('click', async () => {
      const current = prepared;
      if (!current) return;
      try {
        await navigator.clipboard.writeText(current.text);
        if (prepared !== current) return;
        status.textContent = 'Brief copied. Paste it into your email app and send it to viditya.tyagi@gmail.com. Nothing has been sent by this website.';
      } catch {
        if (prepared !== current) return;
        text.focus();
        text.select();
        status.textContent = 'Automatic copy is unavailable. Your brief is selected—copy it manually and paste it into your email app.';
      }
    });

    // Reveal the enhanced form only after its handlers are installed.
    form.hidden = false;
  }

  const photo = document.querySelector('#profile-photo');
  if (photo) {
    photo.addEventListener('error', () => { photo.hidden = true; });
    if (photo.complete && photo.naturalWidth === 0) photo.hidden = true;
  }

  // Hydrate homepage Learnings preview from data/learnings.json if available.
  const previewList = document.querySelector('#learnings-preview');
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

  const makeCard = (entry) => {
    const li = document.createElement('li');
    li.className = 'learning-card';

    const meta = document.createElement('div');
    meta.className = 'learning-meta';
    const badge = document.createElement('span');
    const sourceClass = ['engineering', 'youtube', 'kodekloud', 'task'].includes(entry.source)
      ? 'source-' + entry.source
      : 'source-task';
    badge.className = 'badge ' + sourceClass + (entry.status === 'queued' ? ' status-queued' : '');
    badge.textContent = entry.sourceLabel || entry.source;
    const date = document.createElement('span');
    date.className = 'learning-date';
    date.textContent = entry.date || '';
    meta.append(badge, date);

    const h3 = document.createElement('h3');
    h3.textContent = entry.title;

    const p = document.createElement('p');
    p.textContent = entry.summary;

    const foot = document.createElement('div');
    foot.className = 'learning-footer';
    const href = safeUrl(entry.url);
    if (href) {
      const a = document.createElement('a');
      a.className = 'learning-link';
      a.href = href.startsWith('#') ? 'learnings.html' + href : href;
      a.textContent = (entry.linkLabel || 'Read note') + ' →';
      foot.append(a);
    }
    const st = document.createElement('span');
    st.className = 'learning-status';
    st.textContent = entry.statusLabel || (entry.status === 'queued' ? 'Study queue' : 'Published');
    foot.append(st);

    li.append(meta, h3, p, foot);
    return li;
  };

  if (previewList && typeof fetch === 'function') {
    fetch('data/learnings.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || !Array.isArray(data.entries)) return;
        const pick = [
          data.entries.find((e) => e.source === 'engineering' && e.status === 'published'),
          data.entries.find((e) => e.source === 'kodekloud'),
          data.entries.find((e) => e.source === 'youtube')
        ].filter(Boolean);
        if (pick.length === 3) {
          previewList.replaceChildren(...pick.map(makeCard));
        }
      })
      .catch(() => {
        // Keep static HTML fallback on error or offline file view.
      });
  }
})();
