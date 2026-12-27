# The Catalyst Factory website

A small static site for `thecatalystfactory.com`: a home page with the
business details, a privacy policy, terms of service, and a shipping, returns
and refunds policy. It is what Meta (WhatsApp Business verification) and
payment gateways look at, so the business name, address and contact details
must match your registration documents exactly.

## 1. Fill in your details

Open `site.config.json` and replace every value that starts with `TODO`.
Keep `businessName` exactly as registered: **The Catalyst Factory**.
`gstin` is optional (leave it empty to hide it). The returns, refunds and
delivery days are defaults; change them to what you really offer.

### Sales channels

`channels` in `site.config.json` is the one list of where orders come from.
When a channel launches, change its `status` from `soon` to `live` and build:
its badge, the sample shop and the FAQ answer all follow. Page titles, meta
descriptions and `whatsapp-order-management.html` are written by hand.

### The sample shop

The shop on the home page runs in the visitor's browser (`src/shop.js`) with
made-up sarees and customers. It sends nothing anywhere. The products and
starting stock are at the top of that file. `src/enquiry.js` writes the
message in the contact section; the visitor sends it from their own app.

## 2. Build

```
node build.js            # the real site, into dist/ (stops if anything is still TODO)
node build.js --draft    # a preview with TODO values highlighted in yellow
```

Open `dist/index.html` in a browser to look at it. Links between pages work
once it is served (step 3), because they start at the site root.

## 3. Put it online (Cloudflare Pages, free)

Use the same Cloudflare account that has the domain's DNS.

1. Cloudflare dashboard -> **Workers & Pages** -> **Create** -> **Pages** ->
   **Upload assets**. Name the project `thecatalystfactory`, upload the
   `dist` folder, and deploy. (Or from this folder:
   `npx wrangler pages deploy dist --project-name thecatalystfactory`.)
2. In the project -> **Custom domains** -> add `thecatalystfactory.com`
   (and `www.thecatalystfactory.com`). Cloudflare creates the DNS records and
   the HTTPS certificate.
3. To update the site later: change the files, run `node build.js`, upload
   `dist` again.

Free email forwarding for `hello@` and `privacy@thecatalystfactory.com` to
your Gmail: Cloudflare -> your domain -> **Email** -> **Email Routing**.

## 4. Verify the domain with Meta

1. Meta Business Settings -> **Brand safety** -> **Domains** -> **Add**
   `thecatalystfactory.com` -> choose **DNS TXT record**.
2. Cloudflare -> your domain -> **DNS** -> **Add record**: Type `TXT`,
   Name `@`, Content `facebook-domain-verification=...` (copied from Meta).
3. Wait a few minutes and click **Verify** in Meta.
4. Then start **Business verification** with your registration or GST
   certificate; its name and address must match the site.

## 5. Links Meta asks for in your app settings

In Meta for Developers -> your app -> **App settings** -> **Basic**:

| Field | Value |
|---|---|
| Privacy policy URL | `https://thecatalystfactory.com/privacy` |
| Terms of service URL | `https://thecatalystfactory.com/terms` |
| User data deletion | Data deletion instructions URL: `https://thecatalystfactory.com/data-deletion` |
| App domain | `thecatalystfactory.com` |
| Category | Business and pages |

The site says plainly that the platform uses the official WhatsApp Business
Platform (Cloud API), that each creator connects their own number, that only
customers who wrote first are messaged, and that creators must follow the
WhatsApp Business Messaging and Commerce policies: the points Meta's review
looks for. Keep those statements true as the product changes.

## 6. Search engines and link previews

`node build.js` also writes `sitemap.xml` and `robots.txt`, and adds to each
page the tags that WhatsApp, Instagram and others use for link previews. The
home page also gets structured data (business details, product, and the FAQ)
taken from `site.config.json` and from the FAQ section of `src/index.html`.

- Each page's `<title>` and `<meta name="description">` are what Google shows;
  keep titles under about 60 characters and descriptions under about 155.
- `src/og.png` (1200 x 630) is the link-preview picture; `src/icon.png` is the
  logo and phone home-screen icon.
- A new page is added to the sitemap when it has a `<link rel="canonical">`.
- After the first deploy, submit `https://thecatalystfactory.com/sitemap.xml`
  in Google Search Console -> **Sitemaps**.

## Note

The policies are a sensible starting point for a business that takes orders
on WhatsApp in India (they reflect the DPDP Act 2023 and the Consumer
Protection Act 2019), not legal advice. Have them checked if you can.
