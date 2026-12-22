"""Checks the site before publishing. Exit code 1 if anything is wrong.

    python tools/check_pages.py

index.html, events/ and groups/: a title, a meta description under 170 characters, the right canonical, one <h1>,
JSON-LD that parses (and a FAQPage that matches the on-page FAQ), local files that exist, the phone number of record on every tel:/wa.me link,
no "וואטסאפ"/"ווטסאפ" spelling where the word stands alone, and every gallery photo in script.js on disk.
"""
import json, os, re, sys
sys.stdout.reconfigure(encoding='utf-8')

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://shablonishay.github.io/HaMishkan/'
PHONE_TEL, PHONE_WA = '0505555925', '972505555925'
problems = []


def bad(msg):
    problems.append(msg)


js = open(os.path.join(ROOT, 'script.js'), encoding='utf-8').read()
for n in re.findall(r"\['(\d\d)', '", js):
    for p in (f'assets/gallery/{n}.webp', f'assets/gallery/thumbs/{n}.webp'):
        if not os.path.exists(os.path.join(ROOT, p)):
            bad(f'gallery photo missing: {p}')

for folder in ('', 'events', 'groups'):
    page = (folder + '/' if folder else '') + 'index.html'
    url_of_page = SITE + (folder + '/' if folder else '')
    html = open(os.path.join(ROOT, folder, 'index.html'), encoding='utf-8').read()
    if f'<loc>{url_of_page}</loc>' not in open(os.path.join(ROOT, 'sitemap.xml'), encoding='utf-8').read():
        bad(f'{page}: not in sitemap.xml')

    title = re.search(r'<title>(.*?)</title>', html, re.S)
    if not title or not title.group(1).strip():
        bad(page + ': ' + 'no <title>')
    desc = re.search(r'<meta name="description" content="([^"]*)"', html)
    if not desc:
        bad(page + ': ' + 'no meta description')
    elif len(desc.group(1)) > 170:
        bad(f'{page}: meta description is {len(desc.group(1))} characters, keep it under 170')
    canon = re.search(r'<link rel="canonical" href="([^"]+)"', html)
    if not canon or canon.group(1) != url_of_page:
        bad(f'{page}: canonical should be {url_of_page}')
    if len(re.findall(r'<h1[\s>]', html)) != 1:
        bad(page + ': ' + 'needs exactly one <h1>')
    page_faq = re.findall(r'<summary>(.*?)</summary>\s*<p>(.*?)</p>', html, re.S)
    for block in re.findall(r'<script type="application/ld\+json">(.*?)</script>', html, re.S):
        try:
            data = json.loads(block)
        except ValueError as e:
            bad(f'{page}: JSON-LD does not parse: {e}')
            continue
        for node in data.get('@graph', [data]):
            if node.get('@type') == 'FAQPage':
                schema_faq = [(q['name'], q['acceptedAnswer']['text']) for q in node['mainEntity']]
                if schema_faq != page_faq:
                    bad(page + ': ' + 'FAQPage in the schema does not match the questions and answers on the page, word for word and in order')

    for url in re.findall(r'(?:src|href|srcset)="([^"#:]+?)(?:\?[^"]*)?"', html):
        for part in url.split(','):
            path = part.strip().split(' ')[0]
            if path and not os.path.exists(os.path.join(ROOT, folder, path)):
                bad(f'{page}: missing local file: {path}')

    for num in re.findall(r'href="tel:([^"]+)"', html):
        if num.replace('-', '') != PHONE_TEL:
            bad(f'{page}: tel: link to {num}, the phone of record is {PHONE_TEL}')
    for num in re.findall(r'wa\.me/(\d+)', html + js):
        if num != PHONE_WA:
            bad(f'{page}: wa.me link to {num}, the phone of record is {PHONE_WA}')

    if 'OWNER-OK' in html or 'draft-note' in html:
        bad(page + ': ' + 'an internal draft note is still in the page')
    if 'noindex' in html:
        bad(page + ': ' + 'the page is noindex')

    visible = re.sub(r'<script.*?</script>|<style.*?</style>|<[^>]+>', ' ', html, flags=re.S)
    for word in re.findall(r'(?<![\u05d0-\u05ea])(?:וואטסאפ|ווטסאפ)', visible):
        bad(f'{page}: spelling: "{word}" standing alone should be "וטסאפ"')


if problems:
    print('\n'.join('✗ ' + p for p in problems))
    sys.exit(1)
print('check_pages: all good')
