#!/usr/bin/env node
/**
 * Build the website into dist/ from src/ and site.config.json.
 *
 *   node build.js           refuses to build while any value is still TODO
 *   node build.js --draft   builds anyway (TODO values are highlighted) for a preview
 *
 * In the pages, {{key}} is a value from site.config.json, and
 * <!--#header--> / <!--#footer--> include src/_header.html / src/_footer.html.
 * No dependencies: plain Node.js 18 or newer.
 */
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');
const draft = process.argv.includes('--draft');

const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'site.config.json'), 'utf8'));

const escapeHtml = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const todo = Object.entries(config)
  .filter(([k, v]) => !k.startsWith('_') && typeof v === 'string' && /^TODO\b/.test(v))
  .map(([k]) => k);
if (todo.length && !draft) {
  console.error(`Fill these in site.config.json first (or build a preview with --draft):\n  ${todo.join('\n  ')}`);
  process.exit(1);
}

// Values derived from the config.
const today = new Date();
const values = {
  ...config,
  year: String(today.getFullYear()),
  lastUpdated: config.lastUpdated || today.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }),
  phoneDigits: String(config.phone || '').replace(/[^\d+]/g, ''),
};

const isTodo = (v) => /^TODO\b/.test(String(v));
/** Is position `at` inside a tag (an attribute value) rather than in page text? */
const insideTag = (html, at) => html.lastIndexOf('<', at) > html.lastIndexOf('>', at);

const fill = (html) => html.replace(/\{\{(\w+)\}\}/g, (match, key, at) => {
  if (key === 'gstinLine') {
    return [config.udyam && `<p>Udyam registration: ${escapeHtml(config.udyam)}</p>`, config.gstin && `<p>GSTIN: ${escapeHtml(config.gstin)}</p>`].filter(Boolean).join('');
  }
  if (!(key in values)) {throw new Error(`Unknown placeholder {{${key}}}`);}
  const value = escapeHtml(values[key]);
  // Draft preview: highlight unfilled values in the visible text only.
  return isTodo(values[key]) && !insideTag(html, at) ? `<mark class="todo">${value}</mark>` : value;
});

const header = fs.readFileSync(path.join(SRC, '_header.html'), 'utf8');
const footer = fs.readFileSync(path.join(SRC, '_footer.html'), 'utf8');

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

for (const name of fs.readdirSync(SRC)) {
  if (name.startsWith('_')) {continue;}
  const from = path.join(SRC, name);
  if (name.endsWith('.html')) {
    const page = fs.readFileSync(from, 'utf8').replace('<!--#header-->', header).replace('<!--#footer-->', footer);
    fs.writeFileSync(path.join(DIST, name), fill(page));
  } else {
    fs.copyFileSync(from, path.join(DIST, name));
  }
}

// Cloudflare Pages: security headers for every page.
fs.writeFileSync(path.join(DIST, '_headers'), `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: DENY
  Content-Security-Policy: default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'none'; frame-ancestors 'none'
`);

if (draft && todo.length) {
  fs.appendFileSync(path.join(DIST, 'styles.css'), '\nmark.todo { background: #ffe066; color: #000; }\n');
  console.log(`Draft built in dist/ with ${todo.length} values still TODO (highlighted).`);
} else {
  console.log(`Built in dist/: ${fs.readdirSync(DIST).join(', ')}`);
}
