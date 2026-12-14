# VENISO website, version 3

Design 1's look and feel (dark theme, Archivo and IBM Plex Mono, red glows,
scroll progress bar, reveal-on-scroll, counting figures, game icon marquee,
dropdown navigation) with version 2's operator-first content and much less text.

Plain HTML, CSS and JavaScript. No framework and no build step.

## Pages
- `index.html`: one scrolling home page in design 1's order: hero, operator bar,
  platforms (grouped by what an operator wants to do), Ncell proof, game marquee,
  how we work, about and timeline, FAQ, contact strip.
- One page per platform: `gaming-vas`, `topdoc`, `vplay`, `mtruss`,
  `zero-rated-portal`, `aptifun`, `sdp`, `bespoke-apps`.
- `case-studies.html`, `about.html`, `contact.html`, `mudgames.html`,
  `privacy.html`, `terms.html`, `cookies.html`, `404.html`.

## Connecting-dots background
`assets/js/network.js` (ported from version 2) draws a faint network of red and
white dots and lines on a canvas behind every dark hero and the dark contact
block. It is pure code: no image, no library, no extra request.

- Add it to any block with `data-network="anything"` and include the script.
- Optional `data-network-zone="x0,x1,y0,y1"` (fractions 0 to 1) moves the bright
  hub dots to where the layout has room. The home hero uses `0.55,0.96,0.06,0.3`
  (top right) because its headline runs almost full width.
- About 30fps, pauses when scrolled away or the tab is hidden, and shows one
  still frame for visitors who turn off motion.

## Publish on GitHub Pages
Upload the contents of this folder to the root of a repository (or a subfolder)
and turn on Pages. All links are relative. `.nojekyll` is included.
Canonical links, `sitemap.xml` and `robots.txt` point at https://veniso.com:
change them if the site lives somewhere else.

## Contact form
GitHub Pages can't receive form posts, so the form opens the visitor's email app
with the enquiry filled in, addressed to business@veniso.com. To post enquiries
straight to an inbox, paste a form service endpoint into `FORM_ENDPOINT` near the
bottom of `assets/js/site.js`. Product pages link to `contact.html?product=<page>`,
which pre-ticks that product.

## Placeholders still to fill (search the HTML for these comments)
- `OPERATOR LOGOS` (home page): operator names are text; swap for logos once
  their use is approved.
- `TESTIMONIAL SLOT` (home page): an approved operator quote.
- `CASE STUDY SLOTS` (case studies page): two dashed cards for named cases.
- `LEADERSHIP SLOT` (about page): leadership names and photos, if wanted.
- Hyderabad address: design 1 shows two (iLabs, Madhapur and Eternal Samyuktha,
  Vittal Rao Nagar); this version says only "Madhapur" until VENISO confirms.

All figures are reused from design 1. None were added.
