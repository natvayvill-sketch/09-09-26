# Storybook & Hand-Drawn Detailing — Design

_Date: 2026-11-17 · updated 2026-12-03 with Lee's answers_

## Intent

Visitors should feel like they're reading a **hand-drawn scrapbook or fairytale
book**, not browsing a website. The site already has the scrapbook bones
(polaroids, tape, journal and letter pages, page-flip transition, pets), but
two things still read as "website":

1. Everything decorative is drawn in CSS: perfectly straight lines, plain
   rectangles. Nothing is actually hand-drawn.
2. The era pages, where the world's stories live, are a plain column of
   polaroids with a table of contents made of pill buttons.

The fix is to bring in **Lee's own hand-drawn pieces** (made in Procreate)
and turn each **era page into a storybook chapter**.

## How the two feelings fit together

- The site as a whole stays a **scrapbook**: Home, Work, About and Contact keep
  their collected, pasted-in feel.
- Opening an era turns it into a **storybook chapter**. The scrapbook holds the
  stories.

A throwaway prototype of the storybook era page exists at
`src/pages/spike-storybook.astro` (route `/spike-storybook/`). Lee approved its
look. It is the visual reference for this work; it must be deleted, not
shipped, when this is built.

## Goals

1. **Every era page becomes a storybook chapter** (matching the spike):
   - A chapter title page: a small handwritten kicker line, the era name in
     the chapter font, a hand-drawn divider beneath. The kicker is the **same
     on every era: "Here begins a chapter"** (no chapter numbers, since future
     projects may come from other worlds).
   - The chapter is **one continuous run of plates**, exactly as in the spike:
     every panel of every project in the era, numbered straight through
     (Plate i, ii, iii…). Project titles, tags and the "Tools" line are **not
     shown**; Lee explains tools in person.
   - A **contents page like an old book**: each entry is
     `Title ……… roman numeral`, with a dotted leader line, linking to its
     plate. Replaces the current pill-button table of contents.
   - Each panel becomes a **numbered plate** ("Plate i", "Plate ii"…): the
     image in a polaroid-like mount held on with tape, beside the panel's
     **title** (with a hand-drawn underline) and its **caption set as story
     text**, starting with a large framed **drop-cap** first letter.
   - Plates **alternate image left / image right**; on phones they stack,
     image first.
   - Hand-drawn dividers separate plates; occasional margin doodles.
   - Closes with "~ here ends the chapter ~".
2. **The menu becomes bookmark ribbons** hanging from the top of the page, on
   every page. The current page's ribbon is longer and red.
3. **Lee's dividers replace the CSS dashed lines** wherever a divider appears
   (era chapters on the Work page, era storybook pages).
4. **Later, when Lee draws a cover illustration:** Home becomes the book's
   cover / title page. Not in this round; leave room for it.

## Hand-drawn pieces

Lee draws these and drops them into `public/images/detailing/<kind>/`. The
starter kit Lee is working from (drawn ~2x display size, transparent PNG,
black/dark line art, no words drawn in):

| # | Piece | Approx. size | Where it's used | Status |
|---|---|---|---|---|
| 1 | Dividers | 2000×100 | Under chapter titles, between plates, between eras on Work | **Done**: `public/images/detailing/dividers/divider_1.png`, `divider_2.png`, `divider_3.png` |
| 2 | Scribbles (underlines, a circle) | 600×60 | Under plate titles, current menu item | Not yet |
| 3 | Tape (3–4 styles) | 600×200 | Holding plates, journal page, letter | Not yet |
| 4 | Corner ornament (one, rotated ×4) | 400×400 | Corners of the storybook page | Not yet |
| 5 | Bookmark ribbon / tab (blank) | 300×900 | Menu | Not yet |
| 6 | Drop-cap frame (one, letter set in font) | 500×500 | First letter of each caption | Not yet |
| 7 | Margin doodles (5–10, general: stars, leaves, flowers…) | 500×500 | Scattered in storybook margins, **one shared set** in `public/images/detailing/doodles/` | Not yet |
| 8 | Cover illustration | TBD | Home page cover | Later |

**Rule: a missing piece never shows a placeholder.** Until a drawing exists,
that spot uses a tasteful CSS stand-in (today's tape rectangle, a plain ribbon
shape, a thin rule, no frame around the drop cap, no doodles). Each piece can
go live as soon as Lee draws it, with no other changes needed.

Lee should be able to add a newly drawn piece by **dropping the file in its
folder and changing at most one line** in one obvious place. Pieces with
several variants (dividers, tape, doodles) cycle through whichever variants
exist.

Dividers are already brown-black and should be used as-is (not recoloured).
Later line-art pieces may need tinting to the site's ink colours; the builder
decides how.

## Non-goals

- No change to how a project is added: still one Markdown file, **no new
  frontmatter fields**. The storybook page is built entirely from existing
  fields (`era`, `panels[].title/image/caption`, `links`). `title`, `tags`,
  `type` and `tools` stay in the files (the Work page still uses some of them)
  but aren't shown on the storybook page.
- No change to the pets (Sola), the page-flip transition, or the Living Portrait page.
- The Work page filters keep doing what they do; restyling them is optional
  and minor.
- No cover page for Home yet.

## Anti-goals (would make this a failure even if it works)

- Dashed placeholder boxes or "your drawing here" labels on the live site.
- A storybook page that's hard to read: story text must stay legible on the
  paper (the site recently had an accessibility pass for contrast and tap
  targets; don't regress it).
- Breaking phones: no horizontal scroll at 320px; ribbons must fit or adapt.
- Losing keyboard/screen-reader access: the menu stays a real `<nav>` with
  links and `aria-current`; contents entries stay real links to focusable
  plate anchors; decorative drawings get empty `alt` / `aria-hidden`.
- Hand-drawn PNGs making pages slow (dividers are 100–180 KB each at 2000 px).

## Constraints

- Astro 7 site, deployed to Netlify on push. Content collection schema in
  `src/lib/projectSchema.js`; helpers in `src/lib/projects.js` (tested with
  vitest, `npm test`).
- Fonts already in use: Caveat (handwriting), Libre Baskerville (body),
  Metamorphous (chapter titles). Design tokens in `src/styles/tokens.css`.
- Vintage eras (`isVintageEra`) keep their torn-edge polaroid treatment on
  plates.
- `prefers-reduced-motion` must still be respected.
- Era page metadata (description, link-preview image) must keep working.

## Decided by Lee

- Storybook direction for era pages, as shown in the spike.
- Site stays scrapbook overall; eras become storybook chapters.
- Lee draws the decorative pieces; Claude builds them in.
- Bookmark-ribbon menu on every page.
- One continuous run of plates per chapter, as in the spike; no project
  titles, tags or tools on the page.
- The same kicker wording on every chapter, not chapter numbers.
- One general, shared set of margin doodles for now.

## Calls made by Claude (Lee to check)

- Missing drawings fall back to CSS stand-ins rather than placeholders, so
  this can ship piece by piece.
- Contents numbering and plate numbering use lowercase roman numerals.
- Dividers are shown slightly faded and smaller between plates than under the
  chapter title (as in the spike).
- On an era page (`/work/<era>/`), the **Work** ribbon counts as current.
- The menu keeps its full labels ("Living Portrait" stays as is); ribbons
  size to fit their text.
- Era pages keep the "← Back to scrapbook" link and their existing plate
  anchor IDs (`<project id>-<index>`), so old links keep working.
- The kicker wording is "Here begins a chapter", to pair with the closing
  "~ here ends the chapter ~".
- Plates run in project order (as the era page lists projects today), then
  panel order within each project.
- If a project ever has `links`, they're listed once at the end of the
  chapter (no project has any today).

## Left to the builder

- Component structure, how the "which drawings exist" registry works, and how
  variants are cycled.
- Image optimisation for the hand-drawn pieces (format, resized copies).
- Exact spacing, sizes and stand-in styling, keeping to the spike's look.
- How the layout handles panels with very short or empty captions.
- Whether to restyle the Work page filter buttons to fit.
