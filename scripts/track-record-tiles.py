#!/usr/bin/env python3
"""Pictures for the proof pages on a client quote (worker/docs/quote.js, q.proof).

The client documents are served by the worker, not built by Astro, so they can't use Astro's hashed
images. These are plain files at a fixed address instead:

    public/track-record/<brand>.jpg            a case study's tile
    public/track-record/anthony.jpg            the portrait from the homepage
    public/track-record/badge-winner-2026.png  the award badge that sits on a winner's tile
    public/track-record/sample*.jpg, .png      a made-up tile, portrait and badge for the samples page

A tile is a case study's card picture from the work page (src/components/WorkCard.astro): the lifestyle
photo on the left, and on the right the store on a phone, standing on a blurred copy of the same photo.
It is made from the same two files the work page card uses, so a tile never shows anything the site doesn't:

    src/assets/brands/<brand>/card.*          the lifestyle photo
    src/assets/brands/<brand>/card-screen.*   the phone screen

Run it again whenever one of those is replaced:

    python3 scripts/track-record-tiles.py fuzzball thameen   # these brands' tiles
    python3 scripts/track-record-tiles.py --site             # the portrait and the badge
    python3 scripts/track-record-tiles.py --sample           # the made-up pictures

Needs Pillow (pip install pillow).
"""
import glob
import os
import sys

from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'track-record')
SITE = os.path.join(ROOT, 'src', 'assets', 'site')

# Each half is 4:5, as on the card. 500px wide is three times the size it shows at on a phone, and
# about 300 dots an inch in the PDF.
HALF_W, HALF_H, GAP = 500, 625, 4
INSET = 0.1763          # the phone's inset each side, as ScreenTile's "portrait" tile
SCREEN_RATIO = 376 / 216
WHITE = (255, 255, 255)
DARK = (17, 17, 17)       # --c-surface: the proof pages are black, as the site is


def find(brand, name):
    hits = sorted(glob.glob(os.path.join(ROOT, 'src', 'assets', 'brands', brand, f'{name}.*')))
    if not hits:
        sys.exit(f'No {name} image for {brand} in src/assets/brands/{brand}/')
    return Image.open(hits[0]).convert('RGB')


def cover(im, w, h):
    """Resize and centre-crop to fill w x h, as CSS object-fit: cover does."""
    scale = max(w / im.width, h / im.height)
    im = im.resize((max(w, round(im.width * scale)), max(h, round(im.height * scale))), Image.LANCZOS)
    left, top = (im.width - w) // 2, (im.height - h) // 2
    return im.crop((left, top, left + w, top + h))


def phone_half(photo, screen):
    # The backdrop: the photo at 125%, heavily blurred, under a 20% white veil.
    big = cover(photo, round(HALF_W * 1.25), round(HALF_H * 1.25))
    left, top = (big.width - HALF_W) // 2, (big.height - HALF_H) // 2
    back = big.filter(ImageFilter.GaussianBlur(HALF_W * 0.18)).crop((left, top, left + HALF_W, top + HALF_H))
    back = Image.blend(back, Image.new('RGB', back.size, WHITE), 0.2)
    # The screen: hangs to the bottom edge, cropped from the top of the screenshot.
    w = round(HALF_W * (1 - 2 * INSET))
    h = round(w * SCREEN_RATIO)
    shot = screen.resize((w, max(h, round(screen.height * w / screen.width))), Image.LANCZOS).crop((0, 0, w, h))
    back.paste(shot, ((HALF_W - w) // 2, HALF_H - h))
    return back


def save(im, name, quality=80):
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name)
    if name.endswith('.png'):
        im.save(path, 'PNG', optimize=True)
    else:
        im.save(path, 'JPEG', quality=quality, optimize=True, progressive=True)
    print(f'{os.path.relpath(path, ROOT)}  {im.width}x{im.height}  {os.path.getsize(path) // 1024}KB')


def make(brand):
    photo, screen = find(brand, 'card'), find(brand, 'card-screen')
    # The gap between the halves is the page showing through, so it is the page's black.
    tile = Image.new('RGB', (HALF_W * 2 + GAP, HALF_H), DARK)
    tile.paste(cover(photo, HALF_W, HALF_H), (0, 0))
    tile.paste(phone_half(photo, screen), (HALF_W + GAP, 0))
    save(tile, f'{brand}.jpg')


def make_site():
    """The portrait, cropped 4:5 as the homepage shows it, and the award badge (white on clear)."""
    save(cover(Image.open(os.path.join(SITE, 'anthony.jpg')).convert('RGB'), 900, 1125), 'anthony.jpg', quality=82)
    badge = Image.open(os.path.join(SITE, 'badge-winner-2026.png')).convert('RGBA')
    save(badge.resize((384, round(badge.height * 384 / badge.width)), Image.LANCZOS), 'badge-winner-2026.png')


def make_sample():
    """A made-up tile for the samples page, where nothing may show a real client."""
    grey, mid, light = (86, 86, 86), (120, 120, 120), (57, 57, 57)
    tile = Image.new('RGB', (HALF_W * 2 + GAP, HALF_H), DARK)
    d = ImageDraw.Draw(tile)
    d.rectangle((0, 0, HALF_W - 1, HALF_H - 1), fill=grey)
    d.ellipse((HALF_W // 2 - 90, HALF_H // 2 - 90, HALF_W // 2 + 90, HALF_H // 2 + 90), fill=mid)
    x0 = HALF_W + GAP
    d.rectangle((x0, 0, x0 + HALF_W - 1, HALF_H - 1), fill=light)
    w = round(HALF_W * (1 - 2 * INSET))
    h = round(w * SCREEN_RATIO)
    px, py = x0 + (HALF_W - w) // 2, HALF_H - h
    d.rectangle((px, py, px + w - 1, HALF_H - 1), fill=WHITE)
    soft = (216, 216, 216)
    d.rectangle((px + 24, py + 28, px + w - 25, py + 60), fill=soft)
    d.rectangle((px + 24, py + 84, px + w - 25, py + 300), fill=soft)
    for i in range(4):
        d.rectangle((px + 24, py + 330 + i * 44, px + w - 25 - (60 if i % 2 else 0), py + 352 + i * 44), fill=soft)
    save(tile, 'sample.jpg')
    # A made-up portrait too: a plain figure, nobody's photo.
    person = Image.new('RGB', (900, 1125), light)
    d = ImageDraw.Draw(person)
    d.ellipse((330, 260, 570, 500), fill=mid)
    d.rounded_rectangle((210, 560, 690, 1125 + 200), radius=200, fill=mid)
    save(person, 'sample-person.jpg')
    # And a made-up badge, the size of the real one: bars for words, white on clear.
    badge = Image.new('RGBA', (384, 227), (0, 0, 0, 0))
    d = ImageDraw.Draw(badge)
    for y, w in ((0, 384), (62, 300), (124, 340)):
        d.rectangle((0, y, w - 1, y + 40), fill=WHITE)
    d.rectangle((0, 186, 250, 226), outline=WHITE, width=10)
    save(badge, 'sample-badge.png')


if __name__ == '__main__':
    args = sys.argv[1:]
    if not args:
        sys.exit(__doc__)
    if '--sample' in args:
        make_sample()
    if '--site' in args:
        make_site()
    for brand in [a for a in args if not a.startswith('--')]:
        make(brand)
