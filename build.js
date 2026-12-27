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

// ---- Sales channels: every mention of what is live or coming comes from the config ----
const STATUS = { live: 'Live', soon: 'Coming soon', planned: 'Planned' };
const channels = config.channels || [];
for (const c of channels) {
  if (!STATUS[c.status]) {throw new Error(`Channel "${c.name}": status must be one of ${Object.keys(STATUS).join(', ')}`);}
}
const named = (status) => channels.filter((c) => c.status === status).map((c) => c.inText || c.name);
const listOf = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
values.channelSummary = [['Live today', 'live'], ['Coming soon', 'soon'], ['Planned', 'planned']]
  .filter(([, status]) => named(status).length)
  .map(([label, status]) => `${label}: ${listOf(named(status))}.`).join(' ');

const demoChannels = channels.filter((c) => c.demo);
/** Placeholders that expand to HTML rather than to escaped text. */
const blocks = {
  channelList: () => channels.map((c) => `<li class="${c.status}">
          <h3>${escapeHtml(c.name)}</h3> <span class="badge ${c.status}">${STATUS[c.status]}</span>
          <p>${escapeHtml(c.text)}</p>
        </li>`).join('\n        '),
  demoChannels: () => demoChannels.map((c, i) => `<label><input type="radio" name="channel" value="${escapeHtml(c.id)}" data-name="${escapeHtml(c.name)}" data-in="${escapeHtml(c.inText || c.name)}" data-status="${c.status}"${i === 0 ? ' checked' : ''}><span>${escapeHtml(c.name)}</span></label>`).join('\n            '),
  enquiryChannels: () => [...demoChannels.map((c) => c.name), 'Phone calls'].map((name, i) => `<label><input type="checkbox" id="from-${i}" name="from" value="${escapeHtml(name)}"><span>${escapeHtml(name)}</span></label>`).join('\n            '),
};

const isTodo = (v) => /^TODO\b/.test(String(v));
/** Is position `at` inside a tag (an attribute value) rather than in page text? */
const insideTag = (html, at) => html.lastIndexOf('<', at) > html.lastIndexOf('>', at);

const fill = (html) => html.replace(/\{\{(\w+)\}\}/g, (match, key, at) => {
  if (key === 'gstinLine') {
    return [config.udyam && `<p>Udyam registration: ${escapeHtml(config.udyam)}</p>`, config.gstin && `<p>GSTIN: ${escapeHtml(config.gstin)}</p>`].filter(Boolean).join('');
  }
  if (key in blocks) {return blocks[key]();}
  if (!(key in values)) {throw new Error(`Unknown placeholder {{${key}}}`);}
  const value = escapeHtml(values[key]);
  // Draft preview: highlight unfilled values in the visible text only.
  return isTodo(values[key]) && !insideTag(html, at) ? `<mark class="todo">${value}</mark>` : value;
});

// ---- SEO: social tags, structured data, sitemap ----
const origin = `https://${config.domain}`;
const attr = (html, re) => (html.match(re) || [])[1] || '';
/** JSON-LD block; "<" is escaped so the data can never close the script tag. */
const jsonLd = (data) => `  <script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>\n`;
const unescapeHtml = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const plainText = (html) => unescapeHtml(html.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();

/** Structured data for the home page: who the business is, and what the product is. */
const homeData = (html, description) => {
  const graph = [
    {
      '@type': 'Organization',
      '@id': `${origin}/#organization`,
      name: config.businessName,
      url: `${origin}/`,
      logo: `${origin}/icon.png`,
      email: config.email,
      telephone: values.phoneDigits,
      ...(config.facebook && { sameAs: [config.facebook] }),
      address: {
        '@type': 'PostalAddress',
        streetAddress: config.registeredAddress,
        addressLocality: config.city,
        addressRegion: config.state,
        postalCode: config.pincode,
        addressCountry: 'IN',
      },
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: config.supportEmail,
        telephone: values.phoneDigits,
        areaServed: 'IN',
        availableLanguage: ['en', 'hi'],
      },
    },
    {
      '@type': 'WebSite',
      '@id': `${origin}/#website`,
      name: config.businessName,
      url: `${origin}/`,
      inLanguage: 'en-IN',
      publisher: { '@id': `${origin}/#organization` },
    },
    {
      '@type': 'SoftwareApplication',
      name: config.productName,
      url: `${origin}/`,
      description,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      publisher: { '@id': `${origin}/#organization` },
    },
  ];
  // The FAQ is read from the page itself, so the data always matches what visitors see.
  const faq = (html.match(/<section id="faq"[\s\S]*?<\/section>/) || [''])[0];
  const questions = [...faq.matchAll(/<h3>([\s\S]*?)<\/h3>\s*(?:<\/summary>\s*)?<p>([\s\S]*?)<\/p>/g)].map(([, q, a]) => ({
    '@type': 'Question',
    name: plainText(q),
    acceptedAnswer: { '@type': 'Answer', text: plainText(a) },
  }));
  if (questions.length) {graph.push({ '@type': 'FAQPage', '@id': `${origin}/#faq`, mainEntity: questions });}
  return { '@context': 'https://schema.org', '@graph': graph };
};

/** Add link-preview tags (and, on the home page, structured data) to a built page. */
const sitemap = [];
const addSeo = (html, name) => {
  const canonical = attr(html, /<link rel="canonical" href="([^"]*)"/);
  if (!canonical || /<meta name="robots" content="[^"]*noindex/.test(html)) {return html;}
  const title = attr(html, /<title>([^<]*)<\/title>/);
  const description = attr(html, /<meta name="description" content="([^"]*)"/);
  sitemap.push(canonical);
  const tags = `  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${escapeHtml(config.businessName)}">
  <meta property="og:locale" content="en_IN">
  <meta property="og:url" content="${canonical}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:image" content="${origin}/og.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${escapeHtml(config.businessName)}">
  <meta name="twitter:card" content="summary_large_image">
`;
  const data = name === 'index.html' ? jsonLd(homeData(html, unescapeHtml(description))) : '';
  return html.replace('</head>', `${tags}${data}</head>`);
};

const header = fs.readFileSync(path.join(SRC, '_header.html'), 'utf8');
const footer = fs.readFileSync(path.join(SRC, '_footer.html'), 'utf8');

fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

for (const name of fs.readdirSync(SRC)) {
  if (name.startsWith('_')) {continue;}
  const from = path.join(SRC, name);
  if (name.endsWith('.html')) {
    const page = fs.readFileSync(from, 'utf8').replace('<!--#header-->', header).replace('<!--#footer-->', footer);
    fs.writeFileSync(path.join(DIST, name), addSeo(fill(page), name));
  } else {
    fs.copyFileSync(from, path.join(DIST, name));
  }
}

// For search engines: the list of pages, and where to find it.
sitemap.sort();
fs.writeFileSync(path.join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemap.map((url) => `  <url><loc>${url}</loc></url>`).join('\n')}
</urlset>
`);
fs.writeFileSync(path.join(DIST, 'robots.txt'), `User-agent: *
Allow: /

Sitemap: ${origin}/sitemap.xml
`);

// Cloudflare Pages: security headers for every page.
fs.writeFileSync(path.join(DIST, '_headers'), `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: DENY
  Content-Security-Policy: default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; frame-ancestors 'none'
`);

if (draft && todo.length) {
  fs.appendFileSync(path.join(DIST, 'styles.css'), '\nmark.todo { background: #ffe066; color: #000; }\n');
  console.log(`Draft built in dist/ with ${todo.length} values still TODO (highlighted).`);
} else {
  console.log(`Built in dist/: ${fs.readdirSync(DIST).join(', ')}`);
}
