"""Publish the site to https://shablonishay.github.io/HaMishkan/

This folder's git repository IS the live site (GitHub Pages from main), so publishing is:
run tools/check_pages.py; stamp style.css and script.js in index.html with a content hash
(so phones fetch the new files at once); commit the site files; push; wait until the live
site serves the new version; tell IndexNow (Bing, and through it ChatGPT search and Copilot).

    python tools/publish.py "what changed"

Only run it after the owner approved publishing. research/, notes/ and docs/ are never published.
"""
import hashlib, json, os, re, subprocess, sys, time, urllib.request
sys.stdout.reconfigure(encoding='utf-8')

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://shablonishay.github.io/HaMishkan/'
INDEXNOW_KEY = '83dc276416e7ab23b5873fa106a41ab4'
SITE_FILES = ['index.html', 'style.css', 'script.js', 'favicon.png', 'favicon-64.png', 'apple-touch-icon.png', 'robots.txt', 'sitemap.xml', 'llms.txt',
              'README.md', 'events', 'groups', 'assets', 'tools', '.gitignore', INDEXNOW_KEY + '.txt', 'googlef2f50859eddcb860.html']


def run(*args):
    return subprocess.run(args, cwd=ROOT, check=True, capture_output=True, text=True, encoding='utf-8').stdout.strip()


def stamp(name):
    with open(os.path.join(ROOT, name), 'rb') as f:
        return hashlib.sha1(f.read()).hexdigest()[:8]


def main():
    msg = sys.argv[1] if len(sys.argv) > 1 else 'עדכון האתר'
    if subprocess.run([sys.executable, os.path.join(ROOT, 'tools', 'check_pages.py')]).returncode:
        sys.exit('check_pages failed: nothing was published')
    for page, names in (('index.html', ('style.css', 'script.js')),
                        ('events/index.html', ('style.css', 'assets/pages.css')), ('groups/index.html', ('style.css', 'assets/pages.css'))):
        path = os.path.join(ROOT, page)
        html = open(path, encoding='utf-8', newline='').read()
        up = '../' * page.count('/')
        for name in names:
            attr = 'src' if name.endswith('.js') else 'href'
            html, n = re.subn(rf'{attr}="{re.escape(up + name)}(\?v=[^"]*)?"', f'{attr}="{up}{name}?v={stamp(name)}"', html)
            assert n == 1, (page, name, n)
        open(path, 'w', encoding='utf-8', newline='').write(html)
    run('git', 'add', '-A', '--', *[f for f in SITE_FILES if os.path.exists(os.path.join(ROOT, f))])
    if not run('git', 'diff', '--cached', '--name-only'):
        print('nothing changed')
        return
    run('git', 'commit', '-q', '-m', msg + '\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>')
    run('git', 'push', '-q', 'origin', 'main')
    print('pushed:', run('git', 'log', '--oneline', '-1'))
    want = f'style.css?v={stamp("style.css")}'
    for _ in range(30):
        time.sleep(10)
        try:
            live = urllib.request.urlopen(f'{SITE}?nocache={time.time()}', timeout=20).read().decode('utf-8')
        except OSError:
            continue
        if want in live:
            print('live: the site serves the new version')
            break
    else:
        sys.exit('pushed, but the live site did not update within 5 minutes; check GitHub Pages')
    body = json.dumps({'host': 'shablonishay.github.io', 'key': INDEXNOW_KEY,
                       'keyLocation': f'{SITE}{INDEXNOW_KEY}.txt', 'urlList': [SITE, SITE + 'events/', SITE + 'groups/']}).encode()
    req = urllib.request.Request('https://api.indexnow.org/indexnow', body, {'Content-Type': 'application/json; charset=utf-8'})
    with urllib.request.urlopen(req, timeout=30) as r:
        print('IndexNow:', r.status)


if __name__ == '__main__':
    main()
