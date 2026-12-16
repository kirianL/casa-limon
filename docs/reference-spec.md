# Casa Limón: reference and fidelity notes

This document records what was measured from the visual reference at boat.dev and how Casa Limón translates it. The goal is structural and interaction fidelity, not a copy. All copy, names, data, marks and pixel art are original to Casa Limón.

There is no affiliation with boat.dev or with any cloud infrastructure company.

## Design tokens

| Token | Value |
| --- | --- |
| Text scale | h1 `clamp(40px, 25.14px + 3.81vw, 80px)`, h2 `clamp(32px, 23.09px + 2.29vw, 56px)`, h3 `clamp(24px, 18.06px + 1.52vw, 40px)`, body `clamp(16px, 14.51px + 0.38vw, 20px)`, caption `clamp(14px, 13.26px + 0.19vw, 16px)` |
| Containers | text 720px, content 1248px |
| Page padding | 16px, 32px from 768px, 96px from 1440px |
| Section rhythm | 64px, 96px from 768px |
| Gutter | 16px, 24px from 768px |
| Tap target | 48px, 56px from 768px |
| Button text | 16px, 20px from 768px |
| Grid unit | `--cw: 6px`, `--ch: 12px` |
| Colours | wash `#fefefe`, deep `#08130d`, ocean `#164a2b`, tide `#103a22`, pine `#0a2817`, mist `#eef5ef`, foam `#d2e6d5`, low `#455046`, line `#dce6dc`, leaf-3 `#9cc7a8`, leaf-4 `#63a678`, error-text `#b4391a`, control-border `#4f7f60`, range-track `#4f7f60`, sun `#f6c453`, coral `#e8623f`, cream `#fff3d1` |

Type: Bricolage Grotesque for display, Instrument Sans for text, IBM Plex Mono for code and data, Silkscreen for tiny pixel accents. All are self-hosted under `public/assets/fonts/` with licences in `docs/licenses/`.

## Layout contract

- Header: flex, space between, 24px block padding, 48px logo, caption links with 8px block padding, inverse CTA. On mobile the header keeps the guide link and a menu trigger; the overlay uses display-size white links and a white CTA. Below 390px the header guide link moves into the overlay.
- Hero: ocean field with a 32px wash strip at the bottom, copy in a container of `min(100%, max(720px, (100% - gutter/2) * 2/3))`, H1 capped at `min(text-h1, 8cqw)` in the intro container, subtitle max 720px, install block max 30em, art anchored to the bottom.
- Features: 3 columns of `65 * cw`, space between, gutter gaps, picture first, action bar 48px. At container 948px or less the grid becomes one column and each card becomes a two-column picture and text. Below 768px cards are single column, 48px apart.
- Demo: 5fr CLI and 7fr visual, no gap, 32px CLI padding. The visual always ends with a 48px state bar. Below 804px the columns stack. Below 390px the state bar becomes a column.
- Race: unified 2-column grid (`4fr / 8fr`, `64px` column gap, `20px` row gap). Left column pairs the heading, single-row origin selector + geo icon button, `1:1` 8-bit map (`#mapa-limon`), and compact 2-line readout (`map-info`). Right column spans all three rows with `.track-key`, 13 interactive `<button class="lane-btn">` rows, and `.race-controller` aligned to the bottom. A single collapsible `<details id="notas-ruta">` spans full width beneath. At `984px` or less it stacks cleanly in DOM order (`4:3` map); below `600px` the map switches to `5:4`. Below `486px` lane columns compress to `18px, 7em, 1fr, 6.5ch`.
- Pricing: 2 mode tabs. Desktop calculator areas are `fleet fleet / range compare / quote compare / config compare / . compare` with 48px column gap. Below 876px it stacks as range, quote, config, fleet, compare. Below 32em the choice chips are replaced by selects. Directly below the calculator shell inside `#pricing .wrap` sits `#directorio-hospedajes` (`.stays`), a hairline-ruled editorial listing of curated real stays in Puerto Viejo (synced with the calculator's lodging type and extensible by destination), with category filter buttons kept visible on all widths.
- Proof: ocean band, 48px padding (64px from 768px), quote at h3 size and marks in a 4-column grid. Two proof columns from 52em. Between 32em and 52em the quote and its caption share a row.
- CTA: ocean, isolated grid, copy and install above a bottom pixel pier. From 768px the grid is 2 columns with the install block in the right column spanning two rows. The pier is 240px tall at full width and the whole lower band is a light switch.
- Footer: logo and three link columns plus a compare column. At 768px the grid is 1fr 2fr with compare spanning both. At 1440px it is 3fr 4fr 5fr. The status bar is a mono strip with an inverted `[casa]` chip and a Costa Rica clock.

## Behaviour contract

- Smooth scroll: Lenis on fine pointers only (anchor scrolls at `0.65s`), with native touch scroll elsewhere and no Lenis when reduced motion is requested.
- Motion: GPU `transform` (`translate3d` over `100cqi` track containers for `.racer` lanes) and `opacity` only, hover motion gated to fine pointers and non-selected controls, unified press feedback under 160ms (including `.run`, calculator tabs, `.theme-toggle` and dialog close), one-frame transition freeze on theme switches (excluding `.theme-toggle`), and surgical reduced-motion rules that suppress movement/blur/loops while keeping subtle opacity/color transitions.
- Mobile menu & dialogs: mobile `.menu-list` enters/exits from `top right` (instant close on link navigation), bounded to `100dvh - 88px` with `overscroll-behavior: contain` and bottom safe-area inset; `#notes-dialog` animates bidirectionally with `@starting-style` + `allow-discrete`, switches below `640px` to a bottom sheet (`85dvh`, safe-area padding, top grabber bar) using `cubic-bezier(0.32, 0.72, 0, 1)` over `320ms` (`200ms` close) with 1:1 pointer swipe-down dismissal and linked `--sheet-backdrop` opacity.
- Install tabs: three notes or routes, one copyable command, copy feedback, clipboard fallback.
- Rolling labels: slot-text animates short label changes (copy, demo state and step, race control). Reduced motion swaps the text without rolling.
- Starting point: inline native `<select>` + explicit target-icon geolocation button inside `.origin-bar` (`src/js/race-start.js` + `src/js/race-routes.js`), with mounted live status (`--error-text` / `--control-border` WCAG-compliant tokens). Choosing any origin computes shortest paths over the Costa Rica road, canal, and trail graph via Dijkstra, updates stop times, reorders the 13 race lanes with FLIP (`--duration-panel var(--ease-in-out)`), marks an active origin stop purely via typography (`--accent-text`, weight 500, pin icon in `.rank`, and `"Aquí"`), syncs `.is-selected` + `aria-pressed` between `.lane-btn` rows and `#mapa-limon`, updates heading and track key, and handles geolocation with explicit-permission respect (`PERMISSION_DENIED` stops immediately, while `POSITION_UNAVAILABLE`/`TIMEOUT` falls back to keyless HTTPS IP geolocation on click only, then snaps within 6 km, estimates road link via nearest gateway up to 260 km, or reports out-of-corridor without mutating the chart). Nothing is stored.
- Hero lake: click or Enter adds a boat, ArrowLeft and ArrowRight move the newest, horizontal pointer drag repositions a nearby boat 1:1 while preserving `touch-action: pan-y` vertical scrolling, F toggles lanterns. Maximum eight boats. The lake is a focusable group with live announcements.
- Feature pictures: each is a pressed-state button that swaps art, state and action copy.
- Demo: three steps, a simulated run with a 12-step progress, usage that counts up, a finished completion reveal on title/reset action and lamp pulse, and reduced-motion jumps.
- Race: autoplay when in view, pause and resume, replay, a scrub slider, and a details panel. Racers are positioned on the compositor by elapsed time over each destination's time. Reduced motion shows the final frame.
- Race map (`src/js/race-map.js` + `src/data/limon-geo.json`): integrated into `#benchmark`'s left column (`1:1` desktop, `4:3` tablet, `5:4` mobile) with crisp square-pixel buffers (`240x240`, `280x210`, `240x192`). Renders real geographic vector data (Natural Earth 10m land, OSM Nominatim Limón province and 5 protected parks, OSRM road polylines and Tortuguero canal waypoints) via Web Mercator + 4x4 Bayer dithering, cached static `basePixels`, 2-pass Manhattan shelf transform, and `rAF`-coalesced hover. Displays `12px` uppercase `IBM Plex Mono` stop labels with automatic edge-flipping and anchor proximity yielding (zero clipped or colliding labels across viewports), two-way selection sync with `.lane-btn`, roving-tabindex arrow keys, auto-framed Caribe or San José corridor bounds, light/dark palette redraws, and concise route caption + note link.
- Pricing & stays: days mode (days, lodging, place, rhythm) and budget mode (budget, lodging) are independent. Presets, scenario rows and lodging bars apply values and open a `.difference` panel (no layout-padding animation). Filtering `.stays-list` uses an interruptible WAAPI fade/settle on user updates (opacity-only under reduced motion). Manual calculator edits collapse `.difference`.
- Dialogs: one shared notebook dialog for credits, legal notes, route notes, edition notes, accessibility and the eight place marks. Backdrop and Escape close it, focus returns to the opener.
- Pier lights: the lower band toggles the lit art and announces pressed state.
- Clock: America/Costa_Rica time, updated every 30 seconds.

## Art substitutions

Reference pixel scenes were replaced by original scenes generated with `scripts/pixel.mjs` and the builders in `scripts/extra/`: a harbour hero, three pairs of feature scenes, three demo scenes, four fleet tiers, a pier pair, thirteen racers, eight place marks, two logos, a seal and three lake boats. No reference asset, logo, font file or proprietary glyph set is reused.

## Accessibility and quality

Semantic landmarks, skip link, visible focus, labelled controls, one selected tab per tablist, alt text where images carry meaning, decorative art with empty alt, live regions for copy, lake and race state, reduced-motion support, `viewport-fit=cover` + safe-area insets, scheme-matched `theme-color` metas, `-webkit-tap-highlight-color: transparent`, `@media (hover: hover) and (pointer: fine)` capability-gated hover rules, `touch-action: manipulation`, `>= 16px` mobile form controls, `scrollbar-gutter: stable` + metric-adjusted fallback fonts, and no horizontal overflow at 1440, 1280, 768, 390 and 360px. No middle-dot separators are used in interface copy.
