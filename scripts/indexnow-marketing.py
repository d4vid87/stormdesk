#!/usr/bin/env python3
"""Submit changed marketing pages once the exact HTML is live on Cloudflare Pages."""

from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import re
import subprocess
import sys
import time
from urllib.error import URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
MARKETING = ROOT / 'marketing'
HOST = 'mystormdesk.com'
USER_AGENT = f'StormDesk deployment verification (+https://{HOST}/)'
DEPLOYED_BEACON = re.compile(
    rb'<script[^<>]* src="https://static\.cloudflareinsights\.com/beacon\.min\.js(?:/[^"]*)?"'
    rb'[^<>]*></script>\n?(?=</body>)'
)


def changed_pages(before):
    changed = set(subprocess.check_output(
        ['git', 'diff', '--name-only', before, 'HEAD', '--', 'marketing'],
        cwd=ROOT, text=True,
    ).splitlines())
    for location in ElementTree.parse(MARKETING / 'sitemap.xml').findall('.//{*}loc'):
        url = location.text
        parsed = urlsplit(url)
        if (parsed.scheme, parsed.netloc) != ('https', HOST):
            raise ValueError(f'Unexpected sitemap URL: {url}')
        path = parsed.path.lstrip('/')
        source = MARKETING / (f'{path}index.html' if parsed.path.endswith('/') else f'{path}.html')
        if source.relative_to(ROOT).as_posix() in changed:
            yield url, source.read_bytes()


def is_live(page):
    url, expected = page
    try:
        with urlopen(Request(url, headers={'User-Agent': USER_AGENT}), timeout=10) as response:
            return response.url == url and DEPLOYED_BEACON.sub(b'', response.read()) == expected
    except (URLError, TimeoutError):
        return False


def main(before):
    pages = list(changed_pages(before))
    if not pages:
        print('No changed canonical marketing pages.')
        return

    key_file, = [path for path in MARKETING.glob('*.txt') if re.fullmatch(r'[0-9a-f]{32}', path.stem)]
    key_url = f'https://{HOST}/{key_file.name}'
    pending = [*pages, (key_url, key_file.stem.encode())]
    deadline = time.monotonic() + 240
    with ThreadPoolExecutor(max_workers=8) as pool:
        while pending:
            pending = [page for page, live in zip(pending, pool.map(is_live, pending)) if not live]
            if not pending:
                break
            if time.monotonic() >= deadline:
                raise SystemExit('Cloudflare Pages has not served the new content: ' +
                                 ', '.join(url for url, _ in pending))
            time.sleep(10)

    urls = [url for url, _ in pages]
    print('Verified live before IndexNow submission:', *urls, sep='\n', flush=True)
    request = Request(
        'https://api.indexnow.org/indexnow',
        data=json.dumps({'host': HOST, 'key': key_file.stem, 'keyLocation': key_url, 'urlList': urls}).encode(),
        headers={'Content-Type': 'application/json; charset=utf-8'},
    )
    with urlopen(request, timeout=30) as response:
        if response.status not in (200, 202):
            raise SystemExit(f'Unexpected IndexNow response: HTTP {response.status}')
        print(f'IndexNow accepted {len(urls)} URLs (HTTP {response.status}).')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit(f'Usage: {Path(__file__).name} <previous-commit>')
    main(sys.argv[1])
