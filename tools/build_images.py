"""Builds the gallery photos (assets/gallery) and the share image (assets/og-image.jpg)
from the client's untouched source files. Crop and resize ONLY: no colour, brightness,
sharpening or denoise, and never larger than the source.

    python tools/build_images.py            # writes the files, prints a table
    python tools/build_images.py --dry-run  # only prints what it would do

Per photo it writes, from the largest width down (only widths smaller than the source):
    NN.webp       the largest: min(source width, 1400)
    NN-900.webp   if the largest is wider than 900
    NN-480.webp   if the largest is wider than 480
    thumbs/NN.webp  fits in 240x160
The sizes table (DIM) that script.js needs is printed at the end.

Sources (see notes/handover-2.md for the full table):
  git:<path>   a file in the first commit ead5e1e, before the colour correction of f35ea79
  disk:<path>  a client file on this computer (WhatsApp, untouched)
  keep         no untouched source exists; the current NN.webp stays as it is
               (it was colour-corrected in f35ea79) and only the smaller sizes are made from it
"""
import io, os, subprocess, sys
from PIL import Image, ImageOps

sys.stdout.reconfigure(encoding='utf-8')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GAL = os.path.join(ROOT, 'assets', 'gallery')
CLIENT = r'H:/האחסון שלי/אבא פרוייקטים/אחוזת המשכן'
NEW = CLIENT + '/תמונות נוספות/WhatsApp Image 2026-12-16 at '
SUITE = CLIENT + '/סוויטת דובדבן המשכן/WhatsApp Image 2026-11-03 at '

# number: (source, crop box or None). A crop box is (left, top, right, bottom) in source pixels.
SOURCES = {
    '01': ('git:assets/hero.jpeg', None),
    '02': ('keep', None),
    '03': ('git:assets/3.jpg', None),
    '04': ('git:assets/pool.jpeg', None),
    '05': ('git:assets/12.jpg', None),
    '06': ('git:assets/16.jpg', None),
    '07': ('git:assets/18.jpg', None),
    '08': ('git:assets/5.jpeg', None),
    '09': ('git:assets/19.jpg', None),
    '10': ('git:assets/17.jpg', None),
    '11': ('git:assets/10.jpeg', None),
    '14': ('git:assets/15.jpeg', None),
    '15': ('keep', None),
    '17': ('git:assets/4.jpg', None),
    '19': ('git:assets/22.jpg', None),
    '20': ('git:assets/9.jpg', None),
    '21': ('keep', None),
    '22': ('keep', None),
    '23': ('keep', None),
    '24': ('keep', None),
    '25': ('git:assets/14.jpg', None),
    '26': ('git:assets/21.jpeg', None),
    '27': ('disk:' + SUITE + '00.55.54 (3).jpeg', None),
    '28': ('keep', None),
    '29': ('git:assets/7.jpeg', None),
    '30': ('disk:' + SUITE + '00.55.55.jpeg', None),
    '31': ('keep', None),
    '32': ('keep', None),
    '33': ('git:assets/2.jpg', None),
    # PH1216, 1600x1200, cut to 3:2 at the same height as the 1200x800 files of commit 0dec0fe
    '34': ('disk:' + NEW + '17.38.59 (2).jpeg', (0, 66, 1600, 1133)),
    '35': ('disk:' + NEW + '17.38.59 (1).jpeg', (0, 67, 1600, 1134)),
    '36': ('disk:' + NEW + '17.38.59 (3).jpeg', (0, 66, 1600, 1133)),
    '37': ('disk:' + NEW + '17.38.59.jpeg', (0, 112, 1600, 1179)),
    '38': ('disk:' + NEW + '17.38.58.jpeg', (0, 53, 1600, 1120)),
}
# Share image: photo 34's source, cut to 1200:630 around the same centre, then 1200x630.
OG = ('git:assets/hero.jpeg', (0, 16, 1600, 856))  # villa front at dusk (user, 20.12.2026: the share preview shows the front)

STEPS = (480, 900)
MAX_W = 1400
QUALITY = 80


def load(src):
    kind, path = src.split(':', 1)
    if kind == 'git':
        data = subprocess.run(['git', '-C', ROOT, 'show', f'ead5e1e:{path}'], capture_output=True, check=True).stdout
        im = Image.open(io.BytesIO(data))
    else:
        im = Image.open(path)
    im.load()
    icc = im.info.get('icc_profile')
    im = ImageOps.exif_transpose(im)  # orientation only
    return im.convert('RGB'), icc


def save_webp(im, path, icc, dry):
    if not dry:
        kw = {'icc_profile': icc} if icc else {}
        im.save(path, 'WEBP', quality=QUALITY, method=6, **kw)
    return im.size


def resize_to(im, w):
    if w >= im.width:
        return im
    h = round(im.height * w / im.width)
    return im.resize((w, h), Image.LANCZOS)


def main():
    dry = '--dry-run' in sys.argv
    dims, rows = {}, []
    for n, (src, box) in SOURCES.items():
        largest_path = os.path.join(GAL, f'{n}.webp')
        if src == 'keep':
            im = Image.open(largest_path)
            im.load()
            icc = im.info.get('icc_profile')
            im = im.convert('RGB')
            src_size = im.size
            top = im  # NN.webp itself is not rewritten
        else:
            im, icc = load(src)
            src_size = im.size
            if box:
                im = im.crop(box)
            top = resize_to(im, min(im.width, MAX_W))
            save_webp(top, largest_path, icc, dry)
        made = [f'{n}.webp {top.width}x{top.height}']
        for w in STEPS:
            if w < top.width:
                small = resize_to(top if src == 'keep' else im, w)
                save_webp(small, os.path.join(GAL, f'{n}-{w}.webp'), icc, dry)
                made.append(f'{n}-{w}.webp {small.width}x{small.height}')
        thumb = im.copy()
        thumb.thumbnail((240, 160), Image.LANCZOS)
        if src != 'keep':
            save_webp(thumb, os.path.join(GAL, 'thumbs', f'{n}.webp'), icc, dry)
        dims[n] = top.size
        rows.append(f'| {n} | {src.split(":", 1)[-1].replace(CLIENT, "…")} | {src_size[0]}x{src_size[1]}'
                    f'{" crop " + str(box) if box else ""} | {", ".join(made)} |')

    og_im, og_icc = load(OG[0])
    og = og_im.crop(OG[1]).resize((1200, 630), Image.LANCZOS)
    if not dry:
        kw = {'icc_profile': og_icc} if og_icc else {}
        og.save(os.path.join(ROOT, 'assets', 'og-image.jpg'), 'JPEG', quality=85, optimize=True, progressive=True, **kw)
    rows.append(f'| og-image.jpg | {OG[0].split(":", 1)[1].replace(CLIENT, "…")} | 1600x1200 crop {OG[1]} | 1200x630 |')

    print('\n'.join(rows))
    print('\nconst DIM = {' + ', '.join(f"'{n}': [{w}, {h}]" for n, (w, h) in dims.items()) + '};')


if __name__ == '__main__':
    main()
