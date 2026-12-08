// A photo that fills its box with object-cover is scaled to the box's height when the photo is wider
// than the box (a landscape photo in a portrait or square card). The browser picks a srcset file by
// the box's width alone, so it picks one too small and stretches it: a 3:2 photo in a 4:5 card was
// stretched 1.9 times (Anthony's QA, 8 December 2026). These helpers tell the browser the width the
// photo really needs, and add larger files where the source has them.

type Sized = { width: number; height: number };

/** How much wider than its box a covering photo is drawn. 1 when the photo is as tall as the box or taller. */
export function coverScale(image: Sized, boxRatio: number): number {
  const scale = image.width / image.height / boxRatio;
  return scale > 1.02 ? Math.round(scale * 100) / 100 : 1;
}

/** A sizes value with every length multiplied by the cover scale: "(min-width: 1024px) 31vw, 50vw" style in, calc() out. */
export function coverSizes(sizes: string, image: Sized, boxRatio: number): string {
  const scale = coverScale(image, boxRatio);
  if (scale === 1) return sizes;
  return sizes
    .split(/,(?![^(]*\))/)
    .map((part) => {
      const p = part.trim();
      const m = p.match(/^(\(.*\))\s+(.+)$/);
      const [media, length] = m && !p.startsWith('calc(') ? [m[1] + ' ', m[2]] : ['', p];
      return `${media}calc(${length.replace(/^calc/, '')} * ${scale})`;
    })
    .join(', ');
}

/** The usual widths plus larger ones, up to the source's own width, when the photo is drawn wider than its box. */
export function coverWidths(widths: number[], image: Sized, boxRatio: number): number[] {
  if (coverScale(image, boxRatio) === 1) return widths;
  const extra = [2000, 2400].filter((w) => w <= image.width && w > Math.max(...widths));
  return [...widths, ...extra];
}
