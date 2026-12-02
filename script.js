(() => {
  const form = document.querySelector('#brief');
  const preview = document.querySelector('#brief-preview');
  const text = document.querySelector('#prepared-brief');
  const draft = document.querySelector('#draft-link');
  const status = document.querySelector('#brief-status');
  let prepared = null;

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
  const photo = document.querySelector('#profile-photo');
  photo.addEventListener('error', () => { photo.hidden = true; });
  if (photo.complete && photo.naturalWidth === 0) photo.hidden = true;
})();
