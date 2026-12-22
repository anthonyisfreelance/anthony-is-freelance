# anthonyis.uk

Static site for Anthony is Freelance. Astro + Tailwind v4, hosted on Cloudflare Workers (static assets, see wrangler.jsonc).

## Rules
- Designs come from Figma. Match them exactly; tokens live in `src/styles/global.css`.
- URLs: trailing slash on every page. Never change an existing live URL without a row in the redirect map (`migration/redirect-map.xlsx`). Add a dated row there, and a line on its Changes tab, whenever a URL question comes up.
- Redirects go in `public/_redirects` (true 301s at the edge). Never use Astro's `redirects` config.
- Schema: one `@graph` per page, built by a shared component from entity data with stable `@id`s. Never hand-write JSON-LD per page.
- British English in all copy.
- Keep JavaScript to a minimum. Performance target: 100 on Lighthouse mobile.
- Big screens: from 1920 to 2560px the heading size tokens grow with the screen. Past 2560 the page margin grows so content stops at 2512px and centres, while edge-to-edge images and backgrounds keep running to the screen edges (see the end of `global.css`). Set heading sizes with the type tokens, never fixed px, so they scale too.
- Section headings sit in the left half of a 50/50 split (`lg:w-half`, 676px at 1440), links bottom right. Use `SectionIntro`.
- Edge-to-edge splits (photo to a screen edge, copy beside it) split on the centre line: `lg:grid-cols-2 lg:gap-gutter`, with the page margin only on the copy side.
- Images live by brand: `src/assets/brands/<brand>/`, videos in `public/video/<brand>/`, non-client images in `src/assets/site/`. Naming and the drop-in rules are in `src/assets/brands/README.md`.
- Innovations render from `src/data/innovations.ts`. Each one's still and recording are found by slug (`src/data/media.ts`), so dropping files in needs no code. Screen recordings use `video[data-autoplay]` (the shared script in `Base.astro`); nothing downloads until in view.
- Article covers and recordings sit on the sunken surface, #262626 (`--c-sunken`), never any other dark shade. A cover tile (`src/assets/articles/<slug>/tile.png`, 2400 x 1350) and its loop use that colour as the background. A phone recording inside an article sits in the dark square frame, never as a bare phone clip: 1080 x 1080 on #262626, the screen 560px wide at x 260, y 80, running off the bottom edge, with its poster taken from the recording. Files go in `public/video/articles/<slug>/` and `src/assets/articles/<slug>/` (Anthony, 22 December 2026).
- Articles page: every article is listed on `/articles/`, with no pagination. Past 60 articles it gets a "load more" button, not pages; build that before the 61st article goes live (Anthony, 22 December 2026).

## Working with Claude (Anthony's standing instruction, 10 December 2026)
- Anthony works in Claude chat, not Claude Code. In any chat, attach this repo with push access (add_repo, access "push") as soon as the work needs it.
- Merge pull requests and deploy once the build passes. Don't ask him to confirm, and don't end with "want me to put it live?". He checks changes on the live site.
- Merge with `gh api -X PUT repos/anthonyisfreelance/anthony-is-freelance/pulls/<n>/merge -f merge_method=squash`. The Cloudflare check on pull request branches always fails here; ignore it. Wait for "Workers Builds: anthony-is-freelance" on the new main commit, then check the live page before saying it is live.

## Commands
- `npm run dev` local preview
- `npm run build` production build to `dist/`
