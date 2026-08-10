# Rent vs. Buy Calculator

A single-page rent vs. buy calculator that makes the comparison *fair*: it only
counts the unrecoverable costs of owning (interest, property tax, insurance,
maintenance, HOA, closing/selling costs) and credits the buyer for the equity
and appreciation their home builds — while symmetrically crediting the renter
for investment returns on the down payment they never had to spend.

Plain HTML/CSS/JS. No framework, no build step, no dependencies, no tracking.
Everything is computed in the browser.

![The verdict for a $500,000 home against $2,500 a month in rent, the three
net-cost tiles, the inputs, and the cumulative net cost chart](screenshot.jpg)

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

## Deploy (GitHub Pages)

Live at <https://sinan.github.io/rent-vs-buy/>. Deploys are automatic: push to
`main` and GitHub Pages serves the repo root (no build step; `.nojekyll`
disables Jekyll processing).

**If the site moves to a custom domain**, update the absolute URLs (canonical,
Open Graph, JSON-LD, sitemap, robots) in `index.html`, `sitemap.xml`, and
`robots.txt`. Then submit the sitemap in Google Search Console.

## SEO notes

- Fully static, crawlable content — the methodology and FAQ sections are real
  HTML, not rendered by JS.
- `FAQPage` and `WebApplication` JSON-LD structured data.
- Meta description, canonical, Open Graph, and Twitter card tags.
- `screenshot.jpg` doubles as the social card (`og:image`, `twitter:image`) and
  the README image above, so there is one file to update when the UI changes.
- No render-blocking third-party assets; should score ~100 on Lighthouse.

## License

MIT — see [LICENSE](LICENSE).
