#!/usr/bin/env python3
"""Check the built site in dist/ for broken internal links.

Usage (after `npm run build`):

    python3 scripts/check-links.py            # checks ./dist
    python3 scripts/check-links.py path/to/dist
    python3 scripts/check-links.py --verbose  # also list warnings one by one

Checks (standard library only):
  1. Every internal href/src/srcset in every .html file in dist/ points at a
     file that exists (/practices/ -> dist/practices/index.html; files are
     URL-decoded, so /docs/My%20File.pdf -> dist/docs/My File.pdf).
  2. Every #anchor on a link points at an id that exists on the target page.
     Broken anchors to the seven section pages (and same-page anchors on them)
     are errors; broken anchors elsewhere (old imported content) are warnings.
  3. Every page, post, product and volunteer opportunity path in src/data/*.json
     was built (no existing address may disappear).
  4. No section page has the same id twice (warning on other pages).

Exits with status 1 if there are errors, so it can run in CI.
"""

import json
import os
import re
import sys
from html.parser import HTMLParser
from urllib.parse import unquote, urljoin, urlsplit

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SKIP_SCHEMES = ('http:', 'https:', 'mailto:', 'tel:', 'javascript:', 'data:', 'blob:', 'sms:')
URL_ATTRS = {
    'a': ['href'],
    'link': ['href'],
    'area': ['href'],
    'img': ['src', 'srcset'],
    'source': ['src', 'srcset'],
    'script': ['src'],
    'iframe': ['src'],
    'video': ['src', 'poster'],
    'audio': ['src'],
    'embed': ['src'],
    'object': ['data'],
}


class PageParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.ids = []
        self.urls = []  # (tag, attr, value)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get('id'):
            self.ids.append(attrs['id'])
        if tag == 'a' and attrs.get('name'):
            self.ids.append(attrs['name'])
        for attr in URL_ATTRS.get(tag, []):
            value = attrs.get(attr)
            if not value:
                continue
            if attr == 'srcset':
                for part in value.split(','):
                    url = part.strip().split(' ')[0]
                    if url:
                        self.urls.append((tag, attr, url))
            else:
                self.urls.append((tag, attr, value.strip()))

    handle_startendtag = handle_starttag


def section_paths():
    """Section page addresses, read from src/data/outline.ts (slug: '...' inside section({...}))."""
    path = os.path.join(ROOT, 'src', 'data', 'outline.ts')
    try:
        text = open(path, encoding='utf-8').read()
    except OSError:
        return set()
    return {f'/{slug}/' for slug in re.findall(r"section\(\{\s*slug:\s*'([^']+)'", text)}


def page_url(dist, file):
    rel = os.path.relpath(file, dist).replace(os.sep, '/')
    if rel == 'index.html':
        return '/'
    if rel.endswith('/index.html'):
        return '/' + rel[: -len('index.html')]
    return '/' + rel


def resolve(dist, path):
    """URL path -> (file in dist or None, is_html)."""
    local = unquote(path)
    full = os.path.join(dist, local.lstrip('/'))
    if local.endswith('/'):
        index = os.path.join(full, 'index.html')
        return (index, True) if os.path.isfile(index) else (None, True)
    if os.path.isfile(full):
        return full, full.endswith('.html')
    index = os.path.join(full, 'index.html')
    if os.path.isfile(index):  # /foo without slash (still served by most hosts)
        return index, True
    return None, False


def main(argv):
    verbose = '--verbose' in argv
    args = [a for a in argv if not a.startswith('--')]
    dist = os.path.abspath(args[0] if args else os.path.join(ROOT, 'dist'))
    if not os.path.isdir(dist):
        print(f'No build found at {dist}. Run `npm run build` first.')
        return 2

    sections = section_paths()
    pages = {}  # url -> PageParser
    for dirpath, _, files in os.walk(dist):
        for name in files:
            if name.endswith('.html'):
                file = os.path.join(dirpath, name)
                parser = PageParser()
                with open(file, encoding='utf-8') as fh:
                    parser.feed(fh.read())
                pages[page_url(dist, file)] = parser

    def ids_of(file):
        return set(pages[page_url(dist, file)].ids) if page_url(dist, file) in pages else set()

    errors, warnings = [], []
    checked = 0
    for url, parser in sorted(pages.items()):
        own_ids = set(parser.ids)
        for tag, attr, raw in parser.urls:
            if raw.lower().startswith(SKIP_SCHEMES) or raw.startswith('//'):
                continue
            checked += 1
            target = urljoin(url, raw)
            parts = urlsplit(target)
            fragment = unquote(parts.fragment)
            if raw.startswith('#'):
                if not fragment or fragment == 'top':
                    continue
                if fragment not in own_ids:
                    msg = f'{url}: <{tag} {attr}="{raw}">: no element with id "{fragment}" on this page'
                    (errors if url in sections else warnings).append(msg)
                continue
            file, is_html = resolve(dist, parts.path)
            if file is None:
                errors.append(f'{url}: <{tag} {attr}="{raw}">: {unquote(parts.path)} does not exist')
                continue
            if fragment and is_html and fragment not in ids_of(file):
                msg = f'{url}: <{tag} {attr}="{raw}">: no element with id "{fragment}" on {parts.path}'
                (errors if parts.path in sections or url in sections else warnings).append(msg)

        dupes = sorted({i for i in parser.ids if parser.ids.count(i) > 1})
        if dupes:
            msg = f'{url}: duplicate id(s): {", ".join(dupes)}'
            (errors if url in sections else warnings).append(msg)

    # Every imported address must still be built, except pages removed on purpose
    # (keep in step with removedPages in src/pages/[...path].astro).
    removed = {'/sponsors/'}
    missing = []
    for name in ('pages', 'posts', 'products', 'volunteer-opps'):
        data_file = os.path.join(ROOT, 'src', 'data', f'{name}.json')
        if not os.path.isfile(data_file):
            continue
        for item in json.load(open(data_file, encoding='utf-8')):
            path = item.get('path')
            if path and path not in removed and resolve(dist, path)[0] is None:
                missing.append(f'{name}.json: {path} was not built')
    errors.extend(missing)

    for s in sorted(sections):
        if s not in pages:
            errors.append(f'section page {s} was not built')

    print(f'Checked {checked} internal links on {len(pages)} pages in {os.path.relpath(dist)}; '
          f'{len(sections)} section pages; every imported address checked.')
    if warnings:
        print(f'\n{len(warnings)} warning(s) (old imported content; not failing):')
        for w in warnings if verbose else warnings[:10]:
            print('  ' + w)
        if not verbose and len(warnings) > 10:
            print(f'  ... and {len(warnings) - 10} more (use --verbose)')
    if errors:
        print(f'\n{len(errors)} error(s):')
        for e in errors:
            print('  ' + e)
        return 1
    print('\nOK: no broken internal links.')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
