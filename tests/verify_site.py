"""Browser regression checks for the static portfolio. Sends no email."""
import argparse
import functools
from html.parser import HTMLParser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import threading
from urllib.parse import parse_qs, urlparse
import xml.etree.ElementTree as ET

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class Document(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.elements = []
        self.metadata = []
        self.in_metadata = False
        self.feed(text)

    def handle_starttag(self, tag, attributes):
        attributes = dict(attributes)
        self.elements.append((tag, attributes))
        if tag == 'script' and attributes.get('type') == 'application/ld+json':
            self.in_metadata = True

    def handle_endtag(self, tag):
        if tag == 'script':
            self.in_metadata = False

    def handle_data(self, text):
        if self.in_metadata:
            self.metadata.append(text)


def verify_source():
    doc = Document((ROOT / 'index.html').read_text())
    ids = [a['id'] for _, a in doc.elements if 'id' in a]
    assert len(ids) == len(set(ids)), 'Duplicate IDs'
    assert sum(tag == 'h1' for tag, _ in doc.elements) == 1
    assert sum(tag == 'article' for tag, _ in doc.elements) == 4
    labels = {a.get('for') for tag, a in doc.elements if tag == 'label'}
    for tag, a in doc.elements:
        if tag == 'a' and a.get('href', '').startswith('#'):
            assert a['href'][1:] in ids, a['href']
        if tag in ('input', 'select', 'textarea'):
            assert a.get('id') in labels, a
        if tag == 'script' and 'src' in a:
            assert a['src'] == 'script.js', 'Unexpected remote script'
    learnings_doc = Document((ROOT / 'learnings.html').read_text())
    learnings_ids = [a['id'] for _, a in learnings_doc.elements if 'id' in a]
    assert len(learnings_ids) == len(set(learnings_ids)), 'Duplicate IDs in learnings.html'
    assert sum(tag == 'h1' for tag, _ in learnings_doc.elements) == 1
    learnings_labels = {a.get('for') for tag, a in learnings_doc.elements if tag == 'label'}
    for tag, a in learnings_doc.elements:
        if tag == 'a' and a.get('href', '').startswith('#'):
            assert a['href'][1:] in learnings_ids, a['href']
        if tag in ('input', 'select', 'textarea'):
            assert a.get('id') in learnings_labels, a
        if tag == 'script' and 'src' in a:
            assert a['src'] == 'learnings.js', 'Unexpected remote script in learnings.html'
    learnings_data = json.loads((ROOT / 'data' / 'learnings.json').read_text())
    assert isinstance(learnings_data.get('entries'), list) and len(learnings_data['entries']) >= 3
    for entry in learnings_data['entries']:
        assert entry['source'] in ('engineering', 'task', 'kodekloud', 'youtube')
        assert entry['status'] in ('published', 'queued')
        assert entry.get('title') and entry.get('summary')

    metadata = json.loads(''.join(doc.metadata))
    assert metadata['@type'] == 'ProfilePage'
    assert metadata['mainEntity']['name'] == 'Viditya Tyagi'
    assert metadata['mainEntity']['worksFor']['name'] == 'M-Files'
    assert metadata['mainEntity']['sameAs'] == ['https://github.com/Viditya', 'https://www.linkedin.com/in/viditya']
    sitemap = ET.fromstring((ROOT / 'sitemap.xml').read_text())
    ns = {'s': 'http://www.sitemaps.org/schemas/sitemap/0.9'}
    assert [n.text for n in sitemap.findall('s:url/s:loc', ns)] == [
        'https://viditya.github.io/',
        'https://viditya.github.io/kalki.html',
        'https://viditya.github.io/learnings.html',
    ]
    assert 'Sitemap: https://viditya.github.io/sitemap.xml' in (ROOT / 'robots.txt').read_text()


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def verify_browser(browser, url):
    checks = []
    context = browser.new_context(permissions=['clipboard-read', 'clipboard-write'])
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    for width in (320, 390, 768, 1024, 1440):
        page.set_viewport_size({'width': width, 'height': 900})
        page.goto(url)
        page.wait_for_function('document.querySelector("#profile-photo").complete')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'Overflow: {width}'
        assert page.locator('#profile-photo').evaluate('(img) => img.naturalWidth > 0')
        checks.append(f'{width}px: no overflow, photo loaded')

    page.set_viewport_size({'width': 390, 'height': 844})
    page.goto(url)
    page.locator('.hero a[href="kalki.html"]').click()
    assert page.get_by_role('heading', level=1).inner_text() == 'When can an agent retry?'
    page.set_viewport_size({'width': 320, 'height': 800})
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'Case study overflow'
    for path in ('evidence/replay.py', 'evidence/retry-run.json', 'evidence/retrieval-run.json'):
        assert page.request.get(page.locator(f'a[href="{path}"]').evaluate('(a) => a.href')).ok
    page.goto(url)
    page.set_viewport_size({'width': 390, 'height': 844})
    page.keyboard.press('Tab')
    assert page.locator('.skip').evaluate('(el) => el === document.activeElement')
    page.keyboard.press('Enter')
    assert urlparse(page.url).fragment == 'main'
    page.locator('.mobile-nav summary').click()
    assert page.locator('.mobile-links a').first.is_visible()
    page.locator('.mobile-links a').first.click()
    assert urlparse(page.url).fragment == 'projects'
    page.locator('.mobile-nav summary').click()
    checks.append('keyboard skip link and mobile navigation')
    page.locator('a[href="kalki.html#shared-evidence"]').click()
    assert urlparse(page.url).fragment == 'shared-evidence'
    assert page.locator('#shared-evidence h2').inner_text() == 'Two interfaces, one evidence contract.'
    checks.append('homepage links directly to the shared evidence decision')
    page.goto(url)


    page.locator('#brief button[type=submit]').click()
    assert not page.locator('#brief-preview').is_visible()
    page.locator('#name').fill('A & B — नमस्ते')
    page.locator('#email').fill('invalid')
    page.locator('#focus').select_option(label='LLM / Azure cost optimization')
    page.locator('#challenge').fill('RAG latency > 4s & high spend\nRetain context.')
    page.locator('#outcome').fill('Reduce cost without losing accuracy')
    page.locator('#brief button[type=submit]').click()
    assert not page.locator('#brief-preview').is_visible()
    page.locator('#email').fill('visitor@example.com')
    page.locator('#brief button[type=submit]').click()
    assert page.locator('#brief-preview').is_visible()
    assert page.locator('#prepared-brief').evaluate('(el) => el === document.activeElement')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    link = urlparse(page.locator('#draft-link').get_attribute('href'))
    fields = parse_qs(link.query)
    assert link.path == 'viditya.tyagi@gmail.com'
    assert 'A & B — नमस्ते' in fields['body'][0]
    assert 'RAG latency > 4s & high spend' in fields['body'][0]
    assert 'LLM / Azure cost optimization' in fields['subject'][0]
    assert 'Nothing has been sent' in page.locator('#brief-status').inner_text()
    checks.append('invalid-input rejection; Unicode email encoding; prepared preview')

    for project, focus in [
        ('Project KALKI', 'Multi-agent architecture'),
        ('MCP Chaos Sandbox', 'MCP reliability and testing'),
        ('PragyanOS', 'Engineering collaboration'),
        ('AetherSpatial', 'Embodied AI / robotics'),
    ]:
        page.locator(f'.project-inquiry[data-project="{project}"]').click()
        assert page.locator('#name').input_value() == 'A & B — नमस्ते'
        assert page.locator('#challenge').input_value() == 'RAG latency > 4s & high spend\nRetain context.'
        assert page.locator('#project').input_value() == project
        assert page.locator('#focus').input_value() == focus
        assert not page.locator('#brief-preview').is_visible()
        assert page.locator('#draft-link').get_attribute('href') is None
        page.locator('#brief button[type=submit]').click()
        assert project in page.locator('#prepared-brief').input_value()
        assert project in parse_qs(urlparse(page.locator('#draft-link').get_attribute('href')).query)['body'][0]
    checks.append('all four project CTAs preserve inquiry context and invalidate previous drafts')

    page.locator('#copy-brief').click()
    page.wait_for_function('document.querySelector("#brief-status").textContent.startsWith("Brief copied.")')
    copied = page.evaluate('navigator.clipboard.readText()').replace('\r\n', '\n')
    assert copied == page.locator('#prepared-brief').input_value()
    checks.append('actual clipboard copy')
    page.evaluate("() => { navigator.clipboard.writeText = () => Promise.reject(new Error('Denied')); }")
    page.locator('#copy-brief').click()
    page.wait_for_function('document.querySelector("#brief-status").textContent.startsWith("Automatic copy is unavailable.")')
    assert page.locator('#prepared-brief').evaluate('(el) => el.selectionEnd - el.selectionStart === el.value.length')
    checks.append('clipboard rejection selects manual fallback without false success')

    page.evaluate("() => { window.pendingCopy = null; navigator.clipboard.writeText = () => new Promise(resolve => window.pendingCopy = resolve); }")
    page.locator('#copy-brief').click()
    page.wait_for_function('typeof window.pendingCopy === "function"')
    page.locator('#outcome').fill('Changed target')
    page.evaluate('window.pendingCopy()')
    assert not page.locator('#brief-preview').is_visible()
    assert not page.locator('#prepared-brief').input_value()
    assert page.locator('#draft-link').get_attribute('href') is None
    assert not page.locator('#brief-status').inner_text()
    checks.append('edits invalidate stale drafts and pending clipboard status')

    page.emulate_media(reduced_motion='reduce')
    assert page.evaluate('getComputedStyle(document.documentElement).scrollBehavior') == 'auto'
    page.route('**/photo.jpg', lambda route: route.abort())
    page.goto(url)
    page.wait_for_function('document.querySelector("#profile-photo").hidden')
    assert page.locator('.initials').is_visible()
    assert not errors, errors
    checks.append('reduced motion, failed-image fallback, no runtime errors')

    nojs = browser.new_context(java_script_enabled=False, viewport={'width': 390, 'height': 844})
    plain = nojs.new_page()
    plain.goto(url)
    assert not plain.locator('#brief').is_visible()
    assert plain.locator('noscript').is_visible()
    assert plain.locator('noscript a').get_attribute('href') == 'mailto:viditya.tyagi@gmail.com'
    plain.locator('.mobile-nav summary').click()
    assert plain.locator('.mobile-links a').first.is_visible()
    checks.append('no-JavaScript: form hidden, direct email and menu usable')
    nojs.close()

    # Learnings Lab browser checks
    for width in (320, 390, 768, 1024, 1440):
        page.set_viewport_size({'width': width, 'height': 900})
        page.goto(url + 'learnings.html')
        page.wait_for_selector('#lab-toolbar', state='visible')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'Learnings overflow: {width}'
    page.locator('button[data-filter="kodekloud"]').click()
    assert page.locator('#lab-list .learning-card').count() == 4
    page.locator('button[data-filter="all"]').click()
    page.locator('#lab-search').fill('deadline')
    assert page.locator('#lab-list .learning-card').count() == 1
    page.locator('#lab-search').fill('xyznonexistent')
    assert page.locator('#lab-empty').is_visible()
    page.locator('#lab-search').fill('')
    page.locator('#entry-source').select_option('youtube')
    page.locator('#entry-title').fill('Test YouTube notification takeaway')
    page.locator('#entry-summary').fill('Summary for verifying local JSON generation.')
    page.locator('#entry-takeaways').fill('First takeaway\nSecond takeaway')
    page.locator('#entry-tags').fill('MCP, FinOps')
    page.locator('#entry-form button[type=submit]').click()
    assert page.locator('#snippet-wrap').is_visible()
    snippet = json.loads(page.locator('#snippet-json').input_value())
    assert snippet['source'] == 'youtube'
    assert snippet['tags'] == ['MCP', 'FinOps']
    assert len(snippet['takeaways']) == 2
    page.locator('#entry-title').fill('Edited title invalidates preview')
    assert not page.locator('#snippet-wrap').is_visible()
    assert not errors, errors
    checks.append('learnings.html: 5 viewports, filter/search, JSON builder, edit invalidation')

    context.close()
    return checks


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser', help='Optional Chromium executable path')
    parser.add_argument('--base-url', help='Optional published site to test instead of the local server')
    args = parser.parse_args()
    verify_source()
    server = None
    if args.base_url:
        url = args.base_url
    else:
        server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(QuietHandler, directory=str(ROOT)))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        url = f'http://127.0.0.1:{server.server_port}/'
    try:
        with sync_playwright() as p:
            options = {'executable_path': args.browser} if args.browser else {}
            browser = p.chromium.launch(**options)
            try:
                checks = verify_browser(browser, url)
            finally:
                browser.close()
        print(json.dumps({'passed': ['source anchors, labels, JSON-LD, sitemap, robots', *checks]}, indent=2))
    finally:
        if server:
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    main()
