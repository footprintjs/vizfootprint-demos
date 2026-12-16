// The one logo of every demo: a slim bar the BUILD puts on top of each page, and the same
// mark in the browser tab. A page never draws a logo of its own, so no two can differ.
import { readFileSync } from 'node:fs';

const LOGO = readFileSync(new URL('./logo.svg', import.meta.url), 'utf8').trim();
const ICON = 'data:image/svg+xml,' + encodeURIComponent(LOGO);
const SITE = 'https://footprintjs.github.io/vizfootprint/';

/** The bar's height. A page that fills the window takes it off with `var(--brand-bar, 0px)`. */
const HEIGHT = '48px';

// Inside a shadow root, so no demo's `nav` or `a` rule can restyle it, and it restyles no demo.
const STYLE = `:host{display:block;height:${HEIGHT};color-scheme:light}
nav{box-sizing:border-box;height:100%;display:flex;align-items:center;justify-content:space-between;gap:16px;padding:0 clamp(14px,3.5vw,56px);background:#fff;border-bottom:1px solid #e6e3ee;color:#1d1b22;font:500 14.5px/1.2 ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
a{color:inherit;text-decoration:none;padding-block:9px}
a:hover{text-decoration:underline;text-underline-offset:4px}
a:focus-visible{outline:3px solid #6f52f2;outline-offset:2px;border-radius:4px}
.logo{display:inline-flex;align-items:center;gap:9px;font-size:17px;letter-spacing:-.01em;color:#625f6b}
.logo:hover{text-decoration:none}
.logo svg{width:26px;height:26px}
b{font-weight:720;color:#1d1b22}`;

const name = LOGO + '<span>viz<b>footprint</b></span>';

/** @param {{ offline?: boolean }} options `offline`: one file sent to somebody, so the logo leads nowhere. */
export function brandBar({ offline = false } = {}) {
  const inside = offline
    ? `<span class="logo">${name}</span>`
    : `<a class="logo" href="${SITE}" aria-label="VizFootprint home">${name}</a><a href="${SITE}demos/">All demos</a>`;
  return `<viz-brand><template shadowrootmode="open"><style>${STYLE}</style><nav aria-label="VizFootprint">${inside}</nav></template></viz-brand>`;
}

/** The page with the tab mark and the bar. Refuses a page it cannot find a place in. */
export function brandPage(html, { offline = false, css = '' } = {}) {
  const head = html.indexOf('</head>');
  const body = /<body[^>]*>/.exec(html);
  if (head < 0 || !body || body.index < head) throw new Error('the logo needs a page with </head> and then <body>');
  const top = body.index + body[0].length;
  return html.slice(0, head)
    + `<link rel="icon" type="image/svg+xml" href="${ICON}"><style>:root{--brand-bar:${HEIGHT}}${css}</style>`
    + html.slice(head, top) + brandBar({ offline }) + html.slice(top);
}

/** The same for a Vite build. `post`: Vite has already read the page's own links and styles. */
export function brand(options) {
  return { name: 'vizfootprint-demo:brand', transformIndexHtml: { order: 'post', handler: (html) => brandPage(html, options) } };
}
