#!/usr/bin/env python3
"""Tiles for the track record on a client quote (worker/docs/quote.js, q.proof).

One picture per case study, made to look like its card on the work page (src/components/WorkCard.astro):
the lifestyle photo on the left, and on the right the store on a phone, standing on a blurred copy of
the same photo. A winner's tile carries the organiser's badge in the corner, as its card does.

The client documents are served by the worker, not built by Astro, so they can't use Astro's hashed
images. These are plain files at a fixed address instead:

    public/track-record/<brand>.jpg     (docs.anthonyis.uk/track-record/<brand>.jpg)

Made from the same two files the work page card uses, so a tile never shows anything the site doesn't:

    src/assets/brands/<brand>/card.*          the lifestyle photo
    src/assets/brands/<brand>/card-screen.*   the phone screen

Run it again whenever one of those is replaced:

    python3 scripts/track-record-tiles.py fuzzball thameen              # these brands
    python3 scripts/track-record-tiles.py --badge drink-finder east-at-home   # with the winner badge
    python3 scripts/track-record-tiles.py --sample                      # the made-up tile for the samples page

Needs Pillow (pip install pillow).
"""
import glob
import os
import sys

from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'public', 'track-record')
BADGE = os.path.join(ROOT, 'src', 'assets', 'site', 'badge-winner-2026.png')

# Each half is 4:5, as on the card. 500px wide is three times the size it shows at on a phone.
HALF_W, HALF_H, GAP = 500, 625, 4
INSET = 0.1763          # the phone's inset each side, as ScreenTile's "portrait" tile
SCREEN_RATIO = 376 / 216
WHITE = (255, 255, 255)
DARK = (17, 17, 17)       # --c-surface on the site's dark pages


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


def add_badge(tile):
    # As the card: a corner panel in the site's dark surface colour (the badge is the white-text one),
    # with the badge inside it and even padding.
    panel_h = round(HALF_W * 0.24)
    pad = round(panel_h * 12 / 80)
    badge = Image.open(BADGE).convert('RGBA')
    bh = panel_h - 2 * pad
    badge = badge.resize((round(badge.width * bh / badge.height), bh), Image.LANCZOS)
    ImageDraw.Draw(tile).rectangle((0, 0, badge.width + 2 * pad - 1, panel_h - 1), fill=DARK)
    tile.paste(badge, (pad, pad), badge)


def save(tile, name):
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, f'{name}.jpg')
    tile.save(path, 'JPEG', quality=80, optimize=True, progressive=True)
    print(f'{os.path.relpath(path, ROOT)}  {tile.width}x{tile.height}  {os.path.getsize(path) // 1024}KB')


def make(brand, badge=False):
    photo, screen = find(brand, 'card'), find(brand, 'card-screen')
    tile = Image.new('RGB', (HALF_W * 2 + GAP, HALF_H), WHITE)
    tile.paste(cover(photo, HALF_W, HALF_H), (0, 0))
    tile.paste(phone_half(photo, screen), (HALF_W + GAP, 0))
    if badge:
        add_badge(tile)
    save(tile, brand)


def make_sample():
    """A made-up tile for the samples page, where nothing may show a real client."""
    grey, mid, light = (216, 216, 216), (190, 190, 190), (246, 246, 246)
    tile = Image.new('RGB', (HALF_W * 2 + GAP, HALF_H), WHITE)
    d = ImageDraw.Draw(tile)
    d.rectangle((0, 0, HALF_W - 1, HALF_H - 1), fill=grey)
    d.ellipse((HALF_W // 2 - 90, HALF_H // 2 - 90, HALF_W // 2 + 90, HALF_H // 2 + 90), fill=mid)
    x0 = HALF_W + GAP
    d.rectangle((x0, 0, x0 + HALF_W - 1, HALF_H - 1), fill=light)
    w = round(HALF_W * (1 - 2 * INSET))
    h = round(w * SCREEN_RATIO)
    px, py = x0 + (HALF_W - w) // 2, HALF_H - h
    d.rectangle((px, py, px + w - 1, HALF_H - 1), fill=WHITE)
    d.rectangle((px + 24, py + 28, px + w - 25, py + 60), fill=grey)
    d.rectangle((px + 24, py + 84, px + w - 25, py + 300), fill=grey)
    for i in range(4):
        d.rectangle((px + 24, py + 330 + i * 44, px + w - 25 - (60 if i % 2 else 0), py + 352 + i * 44), fill=grey)
    save(tile, 'sample')


if __name__ == '__main__':
    args = sys.argv[1:]
    if not args:
        sys.exit(__doc__)
    if '--sample' in args:
        make_sample()
    badge = '--badge' in args
    for brand in [a for a in args if not a.startswith('--')]:
        make(brand, badge)
