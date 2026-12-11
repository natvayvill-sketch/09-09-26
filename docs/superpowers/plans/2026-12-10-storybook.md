# Storybook Era Pages & Hand-Drawn Detailing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn every era page into a storybook chapter, make the menu bookmark ribbons, and build in Lee's hand-drawn pieces (dividers, scribbles, circle) with stand-ins for pieces not drawn yet.

**Architecture:** A small build-time registry (`src/lib/detailing.js`) discovers which drawings exist in `public/images/detailing/<kind>/`. Small Astro components (`src/components/drawn/`) each render one kind of piece, or a plain CSS stand-in when none exists. Pure helpers in `src/lib/projects.js` turn an era's projects into numbered plates; `src/pages/work/[era].astro` is rewritten from those. The visual reference is the approved spike, `src/pages/spike-storybook.astro`.

**Tech Stack:** Astro 7, plain CSS, vitest, sharp (already a dependency), Playwright (from the scratchpad, for checks only).

**Spec:** `docs/superpowers/specs/2026-11-17-storybook-design.md`

## Global Constraints

- No new frontmatter fields. The storybook page uses only `era`, `panels[].title/image/caption` and `links`.
- No placeholder boxes or "your drawing here" text on any real page.
- Kicker on every chapter: exactly `Here begins a chapter`. Closing line: exactly `~ here ends the chapter ~`.
- Plates are numbered straight through the chapter in lowercase roman numerals (`Plate i`, `Plate ii`, …). The contents uses the same numerals.
- Project titles, tags and the Tools line are not shown on era pages.
- Keep plate anchor IDs `<project id>-<panel index>` and the `← Back to scrapbook` link.
- Vintage eras (`isVintageEra`) keep the torn-edge polaroid on plates.
- No horizontal scroll at 320px wide on any page.
- The menu stays a real `<nav aria-label="Primary">` list of links with `aria-current="page"`. Decorative drawings have `alt=""` and/or `aria-hidden="true"`.
- `prefers-reduced-motion` is respected (no new animation without the existing reduced-motion rules covering it).
- The pets (Sola), page-flip transition and Living Portrait page are untouched.
- Doodles are one shared, general set (folder `doodles`).

## Review Focus

- **Empty caption** (the schema allows `caption: ""`): the plate shows the title only, with no drop cap and no empty paragraph. Test in Task 2.
- **Caption starting with a quote, space or punctuation** (`"The…`, `  The…`, `…and`): the drop cap holds the opening punctuation with the first letter, not a lone quote mark. Test in Task 2.
- **A drawing folder that doesn't exist yet** (tape, corners, ribbons, frames, doodles today): the page builds and shows the stand-in. Test in Task 1.
- **Menu on nested and odd paths** (`/work/the-age-of-gods/`, `/work`, `/about`): Work is current on era pages; Home is current only on `/`. Test in Task 5.
- **Long labels and titles on a 320px phone** ("Living Portrait", a long era or plate title): they wrap; the page never scrolls sideways. Checked in Task 6.

---

### Task 1: Drawing registry and web-sized copies

**Files:**
- Create: `src/lib/detailing.js`
- Test: `src/lib/detailing.test.js`
- Move: `public/images/detailing/circle.png` → `public/images/detailing/circles/circle.png`
- Generate: a `.webp` next to every PNG in `public/images/detailing/*/`

**Interfaces:**
- Produces: `KINDS`, `listPieces`, `pickPiece` (below), used by every component in Tasks 3–5.

- [ ] **Step 1: Write the failing tests** in `src/lib/detailing.test.js`. Build a temp folder with `mkdtempSync(join(tmpdir(), 'detailing-'))`.

```js
it('lists a kind\'s drawings as site paths, sorted by name', () => {
  // files: dividers/divider_2.png, dividers/divider_1.png
  expect(listPieces('dividers', root)).toEqual([
    '/images/detailing/dividers/divider_1.png',
    '/images/detailing/dividers/divider_2.png',
  ]);
});
it('prefers the .webp copy when both exist', () => {
  // files: scribbles/scribble_1.png, scribbles/scribble_1.webp
  expect(listPieces('scribbles', root)).toEqual(['/images/detailing/scribbles/scribble_1.webp']);
});
it('ignores files that are not .png or .webp (e.g. .DS_Store)', () => { /* expect only the png */ });
it('returns [] for a kind whose folder does not exist yet', () => {
  expect(listPieces('tape', root)).toEqual([]);
});
it('pickPiece cycles through the variants and returns null when there are none', () => {
  expect(pickPiece(['a', 'b'], 3)).toBe('b');
  expect(pickPiece([], 0)).toBeNull();
});
it('the real dividers and scribbles are found', () => {
  expect(listPieces('dividers').length).toBe(3);
  expect(listPieces('scribbles').length).toBe(4);
  expect(listPieces('circles').length).toBe(1);
});
```

- [ ] **Step 2: Run** `npx vitest run src/lib/detailing.test.js`. Expected: FAIL, module not found.

- [ ] **Step 3: Implement `src/lib/detailing.js`.**
  - `export const KINDS = ['dividers', 'scribbles', 'circles', 'tape', 'corners', 'ribbons', 'dropcap-frames', 'doodles']`
  - `export function listPieces(kind, root = 'public/images/detailing')`: read `join(root, kind)` with `node:fs`; return `[]` if it's missing. Keep `.png` and `.webp`, one entry per base name with `.webp` winning, sorted by base name. Return `/images/detailing/<kind>/<file>`. `root` is relative to `process.cwd()`, the project root for both `astro build` and vitest.
  - `export function pickPiece(list, index)` returns `list[index % list.length]`, or `null` for an empty list.
  - Header comment: to add a drawing, drop a PNG in its kind's folder. Optionally run `node scripts/optimize-images.mjs <file>.png` to add a lighter `.webp`, which is used automatically.

- [ ] **Step 4: Run the tests again.** Expected: the temp-folder tests pass. The "real" test fails until Step 5.

- [ ] **Step 5: Move the circle and make the web copies.**

```bash
mkdir -p public/images/detailing/circles
mv public/images/detailing/circle.png public/images/detailing/circles/circle.png
node scripts/optimize-images.mjs public/images/detailing/*/*.png
```

Expected: 8 `.webp` files are printed. Dividers come out 1600px wide (the script's `MAX_EDGE`).

- [ ] **Step 6: Run** `npx vitest run src/lib/detailing.test.js`. Expected: all pass.

- [ ] **Step 7: Commit** (the detailing folder was untracked until now)

```bash
git add src/lib/detailing.js src/lib/detailing.test.js public/images/detailing
git commit -m "Add the hand-drawn detailing registry and web-sized copies of the drawings"
```

---

### Task 2: Storybook plate helpers

**Files:**
- Modify: `src/lib/projects.js` (append)
- Test: `src/lib/projects.test.js` (append)

**Interfaces:**
- Produces:
  - `toRoman(n: number): string`: lowercase, for 1–3999.
  - `storybookPlates(characters): { anchor: string, numeral: string, title: string, image: string, caption: string }[]`
  - `chapterLinks(characters): { label: string, url: string }[]`
  - `dropCapSplit(caption: string): { lead: string, rest: string } | null`

- [ ] **Step 1: Write the failing tests.**

```js
it('toRoman writes lowercase numerals', () => {
  expect([1, 4, 9, 14, 40, 90, 400, 1994].map(toRoman)).toEqual(['i','iv','ix','xiv','xl','xc','cd','mcmxciv']);
});
it('storybookPlates numbers every panel of every project straight through', () => {
  const a = { id: 'a', data: { panels: [{ title: 'Map', image: '/m.webp', caption: 'x' }, { title: 'Two', image: '/t.webp', caption: 'y' }] } };
  const b = { id: 'b', data: { panels: [{ title: 'Three', image: '/3.webp', caption: 'z' }] } };
  expect(storybookPlates([a, b]).map((p) => [p.anchor, p.numeral, p.title])).toEqual([
    ['a-0', 'i', 'Map'], ['a-1', 'ii', 'Two'], ['b-0', 'iii', 'Three'],
  ]);
});
it('chapterLinks gathers every project\'s links once', () => {
  // two projects sharing one url -> listed once, first label kept; no links -> []
});
it('dropCapSplit takes the first letter, keeping opening punctuation with it', () => {
  expect(dropCapSplit('The purest point')).toEqual({ lead: 'T', rest: 'he purest point' });
  expect(dropCapSplit('"Asmani of Cycles"')).toEqual({ lead: '"A', rest: 'smani of Cycles"' });
  expect(dropCapSplit('  …and then')).toEqual({ lead: '…a', rest: 'nd then' });
});
it('dropCapSplit returns null for an empty or letterless caption', () => {
  expect(dropCapSplit('')).toBeNull();
  expect(dropCapSplit('   ')).toBeNull();
  expect(dropCapSplit('…')).toBeNull();
});
```

- [ ] **Step 2: Run** `npx vitest run src/lib/projects.test.js`. Expected: FAIL on the new tests.

- [ ] **Step 3: Implement the four functions** in `src/lib/projects.js`, with the signatures above. `storybookPlates` keeps the given project order (the era page passes them in its existing order), then panel order. `dropCapSplit` trims leading whitespace, then splits after the first letter or digit (`/[\p{L}\p{N}]/u`).

- [ ] **Step 4: Run** `npx vitest run src/lib/projects.test.js`. Expected: PASS.

- [ ] **Step 5: Commit** with the message `Add storybook plate helpers: continuous plates, roman numerals, drop caps`

---

### Task 3: Drawn-piece components

**Files:**
- Create: `src/components/drawn/Divider.astro`, `Scribble.astro`, `DropCap.astro`, `BookPage.astro`
- Modify: `src/components/TapeStrip.astro`

**Interfaces:**
- Consumes: `listPieces`, `pickPiece` (Task 1).
- Produces (props):
  - `Divider`: `{ variant?: number = 0, size?: 'large' | 'small' = 'large' }`
  - `Scribble`: `{ variant?: number = 0 }`. It's an underline placed inside a `position: relative` heading.
  - `DropCap`: `{ lead: string }`
  - `BookPage`: a slot wrapper; corner ornaments when drawn.
  - `TapeStrip`: existing `{ rotate }`, plus `{ variant?: number = 0 }`.

Each component computes `pickPiece(listPieces('<kind>'), variant)` in its frontmatter and renders:

| Component | With a drawing | Stand-in (no drawing) |
|---|---|---|
| Divider | `<img alt="" aria-hidden="true">` from `dividers`, as in the spike: max 30rem wide (`large`), or 18rem at 0.6 opacity (`small`), centred, `height:auto`; colour as drawn | `<hr>`: 1px `var(--color-ink-soft)` line, same width |
| Scribble | `<span aria-hidden="true">` under the text, `height: 0.9rem`, `mask: url(piece) center/100% 100% no-repeat`, `background: var(--scribble-color, var(--color-stain))` (tints the black crayon) | the same span with `border-bottom: 2px solid var(--scribble-color, var(--color-stain))` |
| DropCap | the spike's `.dropcap` box (4.2rem, Metamorphous, `--color-accent-red`) with the `dropcap-frames` piece behind the letter | the same box without a frame |
| BookPage | the spike's `.book` paper, plus 4 `corners` pieces at 4rem, rotated 0/90/180/270°, `aria-hidden` | the paper only |
| TapeStrip | an `<img alt="">` from `tape`, 7rem wide, `var(--rotate)` | today's translucent rectangle (unchanged) |

- [ ] **Step 1: Write the five components** to the table, copying sizes and colours from the spike (`src/pages/spike-storybook.astro`).

- [ ] **Step 2: Run** `npm run build`. Expected: `Complete!` with no errors. The About and Contact pages, which use `TapeStrip`, still build. Their output still contains the `.tape` rectangle, since no `tape` folder exists. Check with `grep -c 'class="tape' dist/about/index.html`, which should print 1 or more.

- [ ] **Step 3: Commit** with the message `Add hand-drawn piece components with plain stand-ins`

---

### Task 4: The storybook era page

**Files:**
- Rewrite: `src/pages/work/[era].astro`
- Delete: `src/pages/spike-storybook.astro`

**Interfaces:**
- Consumes: Task 2 helpers; Task 3 components; existing `Polaroid`, `PageLayout`, `isVintageEra`, `eraDescription`, `slugifyEra`, `groupByEra`, `visibleProjects`.

- [ ] **Step 1: Rewrite the page.** Keep `getStaticPaths` and the `PageLayout` props (title, era, description, image) exactly as they are. Body, in order:
  1. `<p><a class="standalone-link" href="/work/">← Back to scrapbook</a></p>`
  2. `<BookPage>` containing:
     - a header with the kicker `<p class="kicker">Here begins a chapter</p>`, `<h1>{era}</h1>`, and `<Divider variant={0} />`
     - `<nav class="contents" aria-label="Contents">` with an `<h2>Contents</h2>`, then an `<ol>` of `<a href={'#' + plate.anchor}><span>{title}</span><span class="dots"></span><span>{numeral}</span></a>`
     - `<Divider variant={2} />`
     - for each plate `i`: `{i > 0 && <Divider size="small" variant={i % 3} />}`, then `<section class:list={['leaf', { flip: i % 2 }]} id={plate.anchor} tabindex="-1">` containing:
       - a figure: `<TapeStrip variant={i} rotate="-4deg" />` above `<Polaroid src={plate.image} alt={plate.title} caption={'Plate ' + plate.numeral} rotate={i % 2 ? 'var(--tilt-c)' : 'var(--tilt-b)'} vintage={isVintageEra(era)} />`
       - `<div class="story">` with `<h2>{plate.title}<Scribble variant={i} /></h2>`. If `dropCapSplit(plate.caption)` is non-null, add `<p><DropCap lead={split.lead} />{split.rest}</p>`; otherwise no paragraph.
       - if `listPieces('doodles')` is non-empty and `i % 2 === 1`, a doodle `<img alt="" aria-hidden="true">` in the margin (the spike's `.doodle` position)
     - if `chapterLinks(characters)` is non-empty: `<ul class="links">` of `<a href={url}>{label}</a>`
     - `<p class="fin">~ here ends the chapter ~</p>`
  3. CSS: copy the spike's `.title-page`, `.kicker`, `.contents`, `.dots`, `.leaf`, `.flip`, `.story`, `.fin` and the phone media query. Drop every `.ph`, `.legend` and `.ribbons` rule.
  4. Hand-drawn circle on the contents. Set `style={'--circle: url(' + circle + ')'}` on the `<ol>` when `pickPiece(listPieces('circles'), 0)` exists. Give the numeral span a `::after` that shows on `a:hover` and `a:focus-visible`: about 2.2em square, centred on the numeral, `mask: var(--circle) center/contain no-repeat`, `background: var(--color-accent-red)`. With no circle drawing, the numeral is just underlined on hover and focus.

- [ ] **Step 2: Delete** `src/pages/spike-storybook.astro`.

- [ ] **Step 3: Build and inspect the output.** Run `npm run build`, then:

```bash
grep -c 'Here begins a chapter' dist/work/the-age-of-gods/index.html     # 1
grep -o 'Plate [ivx]*' dist/work/the-age-of-gods/index.html | tr '\n' ' '  # Plate i ... Plate vi
grep -c 'id="celestial-drift-0"' dist/work/the-age-of-gods/index.html     # 1 (anchor kept)
grep -c -i 'tools:\|placeholder\|drawing here' dist/work/*/index.html      # all 0
ls dist/spike-storybook 2>/dev/null || echo gone                          # gone
```

- [ ] **Step 4: Run** `npm test`. Expected: all pass.

- [ ] **Step 5: Commit** with the message `Era pages become storybook chapters`

---

### Task 5: Bookmark-ribbon menu

**Files:**
- Create: `src/lib/nav.js`, `src/lib/nav.test.js`
- Modify: `src/components/Nav.astro`

**Interfaces:**
- Produces: `currentNavHref(pathname: string, hrefs: string[]): string | null`

- [ ] **Step 1: Write the failing tests** in `src/lib/nav.test.js`:

```js
const HREFS = ['/', '/work/', '/about/', '/living-portrait/', '/contact/'];
it('matches a page exactly', () => expect(currentNavHref('/about/', HREFS)).toBe('/about/'));
it('treats an era page as Work', () => expect(currentNavHref('/work/the-age-of-gods/', HREFS)).toBe('/work/'));
it('ignores a missing trailing slash', () => expect(currentNavHref('/work', HREFS)).toBe('/work/'));
it('only marks Home on the home page', () => {
  expect(currentNavHref('/', HREFS)).toBe('/');
  expect(currentNavHref('/contact/thanks/', HREFS)).toBe('/contact/');
  expect(currentNavHref('/nope/', HREFS)).toBeNull();
});
```

- [ ] **Step 2: Run** `npx vitest run src/lib/nav.test.js`. Expected: FAIL.

- [ ] **Step 3: Implement `currentNavHref`.** Normalise the path to end in `/`. Use an exact match first; otherwise use the longest href other than `/` that the path starts with; otherwise `null`.

- [ ] **Step 4: Run the tests.** Expected: PASS.

- [ ] **Step 5: Restyle `Nav.astro` as ribbons.** Keep the markup `<nav class="nav" aria-label="Primary"><ul><li><a aria-current>` and set `aria-current="page"` from `currentNavHref(Astro.url.pathname, links.map(l => l.href))`. Styling:
  - The ribbons are right-aligned and hang from the top of the window over the paper. There's no bar background or bottom border; `flex-wrap: wrap` with a `0.5rem` gap.
  - Each ribbon is `min-width: 4.2rem`, with padding `0.6rem 0.7rem 1.4rem` and the label in Caveat. Its shape is `clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 82%, 0 100%)` (the spike's notch). The background is `var(--color-accent-teal)` with `var(--color-paper)` text.
  - When `ribbons` has a piece, use it as `mask: url(piece) center/100% 100%` instead of the clip-path.
  - The current ribbon is `1rem` longer, uses `var(--color-accent-red)`, and gets a `<Scribble>` under its label, tinted with `--color-paper` through a CSS variable the Scribble reads (`background: var(--scribble-color, var(--color-stain))`).
  - Hover and focus drop the ribbon `0.25rem`, inside the existing reduced-motion rule. `:focus-visible` gets a `2px solid var(--color-ink)` outline with offset.
  - At `max-width: 40rem`: `min-width: 3.4rem`, `font-size: 1rem`, and labels may wrap (`white-space: normal`, `max-width: 5.5rem`, centred).
  - The `.page` top padding in `PageLayout` grows enough that the longest ribbon doesn't cover the page's first heading.

- [ ] **Step 6: Build.** Run `npm run build`, then `grep -o 'aria-current="page"[^>]*>[^<]*' dist/work/the-age-of-gods/index.html`. Expected: one match, on the Work link.

- [ ] **Step 7: Commit** with the message `Menu becomes bookmark ribbons; Work stays current on era pages`

---

### Task 6: Dividers on the Work page, browser checks, ship

**Files:**
- Modify: `src/components/Chapter.astro`, `src/pages/work/index.astro`
- Check script (scratchpad, not committed): `<scratchpad>/pw/storybook-check.mjs`

**Interfaces:**
- Consumes: `Divider` (Task 3).

- [ ] **Step 1: Replace Chapter's dashed divider.** Give `Chapter.astro` an optional `index` prop (default 0) and replace `.chapter-divider` with `<Divider variant={index} />`. In `work/index.astro`, pass `index={i}` from `eras.map((era, i) => …)`.

- [ ] **Step 2: Write the Playwright check** (system Chrome, `playwright-core@1.65.1` from the scratchpad). Load `/`, `/work/`, `/work/the-age-of-gods/`, `/work/the-common-era/`, `/about/` and `/contact/` at 320×800 and 1200×900 against `npm run preview`. For each, assert:
  - `document.documentElement.scrollWidth <= innerWidth`
  - no response with status ≥ 400
  - every `img` has `naturalWidth > 0`
  - no visible text matching `/drawing here|placeholder/i`

  On `/work/the-age-of-gods/`, also assert:
  - the number of contents links equals the number of `.leaf` sections
  - clicking the first contents link makes `location.hash === '#celestial-drift-0'`
  - exactly one nav link has `aria-current="page"`, and its text is `Work`

  Save full-page screenshots of the era page at both widths.

- [ ] **Step 3: Run** `npm test && npm run build && (npm run preview &) && node <scratchpad>/pw/storybook-check.mjs`. Expected: every assertion passes. Then look at the screenshots: the layout matches the spike (title page, contents, alternating taped plates, scribble underlines, dividers, closing line), and the 320px shot has nothing cut off.

- [ ] **Step 4: Show Lee locally.** Give Lee `http://localhost:4321/work/the-age-of-gods/` (from `npm run dev`) and wait for approval before pushing; pushing to `main` deploys the live site.

- [ ] **Step 5: Commit and push** after approval:

```bash
git add src/components/Chapter.astro src/pages/work/index.astro
git commit -m "Work page uses the hand-drawn dividers"
git push origin main && git push living-portrait main
```

Then confirm the live era page shows `Here begins a chapter` (`curl -s https://celadon-caramel-541f97.netlify.app/work/the-age-of-gods/ | grep -c 'Here begins a chapter'` prints 1).
