# Rent vs. Buy Calculator

A single-page rent vs. buy calculator that makes the comparison *fair*: it only
counts the unrecoverable costs of owning (interest, property tax, insurance,
maintenance, HOA, closing/selling costs) and credits the buyer for the equity
and appreciation their home builds — while symmetrically crediting the renter
for investment returns on the down payment they never had to spend.

Plain HTML/CSS/JS. No framework, no build step, no dependencies, no tracking.
Everything is computed in the browser.

## The model

Simulated month by month over the chosen time horizon:

- **Net cost of buying** = down payment + closing costs + all monthly outflows
  − (home value × (1 − selling costs %) − remaining loan balance)
  − owner's investment gains
- **Net cost of renting** = total rent paid − renter's investment gains
  (portfolio seeded with the down payment + closing costs; each month the
  cheaper side invests the cash-flow difference)

Property tax, insurance, and maintenance scale with the current (appreciating)
home value. Rent grows annually. Investment returns compound monthly.
Intentionally excluded for transparency: income-tax effects (mortgage-interest
deduction, capital-gains tax) and inflation adjustment.

## Run locally

Any static file server works:

```sh
python3 -m http.server 8080
# or: npx serve .
```

## Deploy to Cloudflare Pages

Direct upload (no git required):

```sh
npx wrangler pages deploy . --project-name rent-vs-buy
```

Or connect the repo in the Cloudflare dashboard (Workers & Pages → Create →
Pages): no build command, output directory `/`.

**After you have a domain**, update the absolute URLs (canonical, Open Graph,
JSON-LD, sitemap, robots) in `index.html`, `sitemap.xml`, and `robots.txt` —
they currently point at `https://rent-vs-buy.pages.dev/`. Then submit the
sitemap in Google Search Console.

## SEO notes

- Fully static, crawlable content — the methodology and FAQ sections are real
  HTML, not rendered by JS.
- `FAQPage` and `WebApplication` JSON-LD structured data.
- Meta description, canonical, Open Graph, and Twitter card tags.
- No render-blocking third-party assets; should score ~100 on Lighthouse.
