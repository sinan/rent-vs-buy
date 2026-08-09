"use strict";

/* ---------------------------------------------------------------------------
 * Rent vs. Buy — fair-comparison model
 *
 * Buying net cost  = down payment + closing costs + all monthly outflows
 *                    − (home value × (1 − selling %) − loan balance)
 *                    − owner's investment gains
 * Renting net cost = all rent paid − renter's investment gains
 *
 * The renter's portfolio starts with the down payment + closing costs they
 * never spent. Each month, whichever side is cheaper invests the difference,
 * so both sides face the same total budget and the comparison is symmetric.
 * ------------------------------------------------------------------------- */

const INPUT_IDS = [
  "price",
  "down",
  "rate",
  "term",
  "closing",
  "selling",
  "tax",
  "insurance",
  "maintenance",
  "hoa",
  "rent",
  "rentGrowth",
  "appreciation",
  "invReturn",
  "horizon",
];

function readInputs() {
  const v = {};
  for (const id of INPUT_IDS) {
    const n = parseFloat(document.getElementById(id).value);
    v[id] = Number.isFinite(n) ? n : 0;
  }
  v.price = Math.max(1, v.price);
  v.rent = Math.max(1, v.rent);
  v.horizon = Math.min(40, Math.max(1, Math.round(v.horizon)));
  v.term = Math.min(40, Math.max(1, Math.round(v.term)));
  v.down = Math.min(100, Math.max(0, v.down));
  return v;
}

function simulate(v) {
  const months = v.horizon * 12;
  const downAmt = (v.price * v.down) / 100;
  const closingCost = (v.price * v.closing) / 100;
  const loan0 = v.price - downAmt;
  const mRate = v.rate / 100 / 12;
  const nPay = v.term * 12;
  const payment =
    loan0 <= 0
      ? 0
      : mRate > 0
        ? (loan0 * mRate) / (1 - Math.pow(1 + mRate, -nPay))
        : loan0 / nPay;

  const valueFactor = Math.pow(1 + v.appreciation / 100, 1 / 12);
  const invFactor = Math.pow(1 + v.invReturn / 100, 1 / 12);
  const sellPct = v.selling / 100;

  let balance = loan0;
  let homeValue = v.price;
  let rentNow = v.rent;

  // Renter invests the cash they never had to put into the house.
  let portRent = downAmt + closingCost;
  let contribRent = portRent;
  let portBuy = 0;
  let contribBuy = 0;

  let cumBuyOut = downAmt + closingCost;
  let cumRent = 0;
  const totals = {
    interest: 0,
    principal: 0,
    tax: 0,
    insurance: 0,
    maintenance: 0,
    hoa: 0,
  };
  let firstYearOwnCost = 0;

  const buySeries = [];
  const rentSeries = [];
  // cumulative per-month components, for the hover tooltip
  const detail = {
    interest: [0],
    principal: [0],
    expenses: [0],
    rentPaid: [0],
    gainsBuy: [0],
    gainsRent: [0],
    equity: [],
  };
  const equity0 = homeValue * (1 - sellPct) - balance;
  detail.equity.push(equity0);
  buySeries.push(cumBuyOut - equity0);
  rentSeries.push(0);

  for (let m = 1; m <= months; m++) {
    const interest = balance * mRate;
    let pay = 0;
    if (balance > 0.005 && m <= nPay) {
      pay = Math.min(payment, balance + interest);
    }
    const principal = Math.max(0, pay - interest);
    if (pay > 0) balance = Math.max(0, balance - principal);

    homeValue *= valueFactor;
    const tax = (homeValue * v.tax) / 100 / 12;
    const ins = (homeValue * v.insurance) / 100 / 12;
    const maint = (homeValue * v.maintenance) / 100 / 12;
    const ownCost = pay + tax + ins + maint + v.hoa;

    totals.interest += pay > 0 ? interest : 0;
    totals.principal += principal;
    totals.tax += tax;
    totals.insurance += ins;
    totals.maintenance += maint;
    totals.hoa += v.hoa;
    if (m <= 12) firstYearOwnCost += ownCost - principal;

    portRent *= invFactor;
    portBuy *= invFactor;
    const diff = ownCost - rentNow;
    if (diff > 0) {
      portRent += diff;
      contribRent += diff;
    } else if (diff < 0) {
      portBuy += -diff;
      contribBuy += -diff;
    }

    cumBuyOut += ownCost;
    cumRent += rentNow;

    const equityNet = homeValue * (1 - sellPct) - balance;
    buySeries.push(cumBuyOut - equityNet - (portBuy - contribBuy));
    rentSeries.push(cumRent - (portRent - contribRent));

    detail.interest.push(totals.interest);
    detail.principal.push(totals.principal);
    detail.expenses.push(
      totals.tax + totals.insurance + totals.maintenance + totals.hoa,
    );
    detail.rentPaid.push(cumRent);
    detail.gainsBuy.push(portBuy - contribBuy);
    detail.gainsRent.push(portRent - contribRent);
    detail.equity.push(equityNet);

    if (m % 12 === 0) rentNow *= 1 + v.rentGrowth / 100;
  }

  let breakevenMonth = null;
  for (let m = 1; m <= months; m++) {
    if (buySeries[m] <= rentSeries[m]) {
      breakevenMonth = m;
      break;
    }
  }

  return {
    months,
    buySeries,
    rentSeries,
    detail,
    upfront: downAmt + closingCost,
    breakevenMonth,
    netBuy: buySeries[months],
    netRent: rentSeries[months],
    monthlyOwnCost: firstYearOwnCost / Math.min(12, months),
    downAmt,
    closingCost,
    totals,
    saleProceeds: homeValue * (1 - sellPct) - balance,
    gainsBuy: portBuy - contribBuy,
    gainsRent: portRent - contribRent,
    cumRent,
    finalHomeValue: homeValue,
  };
}

/* ------------------------------- formatting ------------------------------ */

const fmtFull = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

function money(x) {
  return fmtFull.format(Math.round(x));
}

function moneyCompact(x) {
  const sign = x < 0 ? "−" : "";
  const a = Math.abs(x);
  if (a >= 1e6)
    return (
      sign + "$" + (a / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace(/\.0$/, "") + "M"
    );
  if (a >= 1e3) return sign + "$" + Math.round(a / 1e3) + "K";
  return sign + "$" + Math.round(a);
}

function monthsLabel(m) {
  const y = Math.floor(m / 12);
  const mo = m % 12;
  const parts = [];
  if (y > 0) parts.push(y + (y === 1 ? " year" : " years"));
  if (mo > 0) parts.push(mo + (mo === 1 ? " month" : " months"));
  return parts.join(", ");
}

function yearsLabel(months) {
  const y = months / 12;
  if (months % 12 === 0) return y + (y === 1 ? " year" : " years");
  return y.toFixed(1) + " years";
}

/* --------------------------------- chart -------------------------------- */

const CHART = { w: 720, h: 330, top: 14, right: 88, bottom: 30, left: 56 };

function niceTicks(min, max, count) {
  const span = max - min || 1;
  const step0 = span / Math.max(1, count);
  const mag = Math.pow(10, Math.floor(Math.log10(step0)));
  let step = mag;
  for (const k of [1, 2, 2.5, 5, 10]) {
    if (mag * k >= step0) {
      step = mag * k;
      break;
    }
  }
  const ticks = [];
  for (
    let t = Math.ceil(min / step) * step;
    t <= max + step * 1e-6;
    t += step
  ) {
    ticks.push(Math.abs(t) < step * 1e-6 ? 0 : t);
  }
  return ticks;
}

function renderChart(sim, horizonYears) {
  document.getElementById("tooltip").hidden = true;
  const host = document.getElementById("chart");
  const { w, h, top, right, bottom, left } = CHART;
  const pw = w - left - right;
  const ph = h - top - bottom;
  const n = sim.months;

  const allVals = sim.buySeries.concat(sim.rentSeries, [0]);
  let yMin = Math.min(...allVals);
  let yMax = Math.max(...allVals);
  if (yMax === yMin) yMax = yMin + 1;
  const pad = (yMax - yMin) * 0.06;
  yMin -= pad;
  yMax += pad;

  const x = (m) => left + (m / n) * pw;
  const y = (val) => top + (1 - (val - yMin) / (yMax - yMin)) * ph;

  const path = (series) =>
    series
      .map(
        (val, i) =>
          (i === 0 ? "M" : "L") + x(i).toFixed(2) + "," + y(val).toFixed(2),
      )
      .join("");

  const yTicks = niceTicks(yMin, yMax, 5);
  const xStep = horizonYears <= 10 ? 1 : horizonYears <= 20 ? 2 : 5;
  const xTicks = [];
  for (let yr = 0; yr <= horizonYears; yr += xStep) xTicks.push(yr);

  let g = "";

  // cost/gain background washes: red fades in above the zero line, green below
  const yZero = Math.max(top, Math.min(top + ph, y(0)));
  g +=
    `<defs>` +
    `<linearGradient id="grad-loss" gradientUnits="userSpaceOnUse" x1="0" y1="${yZero}" x2="0" y2="${top}">` +
    `<stop offset="0" style="stop-color:var(--loss)" stop-opacity="0"/>` +
    `<stop offset="1" style="stop-color:var(--loss)" stop-opacity="0"/>` +
    `</linearGradient>` +
    `<linearGradient id="grad-gain" gradientUnits="userSpaceOnUse" x1="0" y1="${yZero}" x2="0" y2="${top + ph}">` +
    `<stop offset="0" style="stop-color:var(--gain)" stop-opacity="0"/>` +
    `<stop offset="1" style="stop-color:var(--gain)" stop-opacity="0"/>` +
    `</linearGradient>` +
    `</defs>`;
  if (yZero - top > 0.5) {
    g += `<rect x="${left}" y="${top}" width="${pw}" height="${(yZero - top).toFixed(2)}" fill="url(#grad-loss)"/>`;
  }
  if (top + ph - yZero > 0.5) {
    g += `<rect x="${left}" y="${yZero.toFixed(2)}" width="${pw}" height="${(top + ph - yZero).toFixed(2)}" fill="url(#grad-gain)"/>`;
  }

  // horizontal gridlines + y labels
  for (const t of yTicks) {
    const yy = y(t).toFixed(2);
    const isZero = t === 0 && yMin < 0;
    g += `<line x1="${left}" x2="${left + pw}" y1="${yy}" y2="${yy}" stroke="${isZero ? "var(--baseline)" : "var(--grid)"}" stroke-width="1"/>`;
    g += `<text x="${left - 8}" y="${yy}" dy="0.34em" text-anchor="end" class="ax">${moneyCompact(t)}</text>`;
  }
  // x axis
  const yBase = (top + ph).toFixed(2);
  g += `<line x1="${left}" x2="${left + pw}" y1="${yBase}" y2="${yBase}" stroke="var(--baseline)" stroke-width="1"/>`;
  for (const yr of xTicks) {
    const xx = x(yr * 12).toFixed(2);
    g += `<text x="${xx}" y="${top + ph + 18}" text-anchor="middle" class="ax">${yr}${yr === xTicks[xTicks.length - 1] ? " yrs" : ""}</text>`;
  }

  // breakeven marker
  if (sim.breakevenMonth !== null && sim.breakevenMonth > 0) {
    const bx = x(sim.breakevenMonth).toFixed(2);
    g += `<line x1="${bx}" x2="${bx}" y1="${top}" y2="${top + ph}" stroke="var(--baseline)" stroke-width="1" opacity="0.8"/>`;
    g += `<text x="${bx}" y="${top - 2}" text-anchor="middle" class="ax">breakeven</text>`;
  }

  // a $ above each curve where that option starts making money overall
  const firstNegative = (series) => {
    for (let m = 1; m < series.length; m++) if (series[m] < 0) return m;
    return null;
  };
  for (const [series, color] of [
    [sim.buySeries, "var(--series-buy)"],
    [sim.rentSeries, "var(--series-rent)"],
  ]) {
    const mB = firstNegative(series);
    if (mB !== null) {
      g += `<text x="${x(mB).toFixed(2)}" y="${(y(series[mB]) - 9).toFixed(2)}" text-anchor="middle" class="dollar" fill="${color}">$</text>`;
    }
  }

  // series lines
  g += `<path d="${path(sim.buySeries)}" fill="none" stroke="var(--series-buy)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  g += `<path d="${path(sim.rentSeries)}" fill="none" stroke="var(--series-rent)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;

  // end markers with surface ring
  const endBuyY = y(sim.buySeries[n]);
  const endRentY = y(sim.rentSeries[n]);
  const endX = x(n);
  g += `<rect x="${endX - 4}" y="${endBuyY - 4}" width="8" height="8" fill="var(--series-buy)" stroke="var(--surface)" stroke-width="2"/>`;
  g += `<rect x="${endX - 4}" y="${endRentY - 4}" width="8" height="8" fill="var(--series-rent)" stroke="var(--surface)" stroke-width="2"/>`;

  // direct end labels (nudge apart if they collide)
  let lBuyY = endBuyY,
    lRentY = endRentY;
  if (Math.abs(lBuyY - lRentY) < 26) {
    const mid = (lBuyY + lRentY) / 2;
    if (lBuyY <= lRentY) {
      lBuyY = mid - 13;
      lRentY = mid + 13;
    } else {
      lBuyY = mid + 13;
      lRentY = mid - 13;
    }
  }
  g += `<text x="${endX + 9}" y="${lBuyY}" dy="-0.15em" class="end-label">Buying</text>`;
  g += `<text x="${endX + 9}" y="${lBuyY}" dy="0.95em" class="end-value">${moneyCompact(sim.buySeries[n])}</text>`;
  g += `<text x="${endX + 9}" y="${lRentY}" dy="-0.15em" class="end-label">Renting</text>`;
  g += `<text x="${endX + 9}" y="${lRentY}" dy="0.95em" class="end-value">${moneyCompact(sim.rentSeries[n])}</text>`;

  // hover layer
  g += `<line id="crosshair" x1="0" x2="0" y1="${top}" y2="${top + ph}" stroke="var(--baseline)" stroke-width="1" visibility="hidden"/>`;
  g += `<rect id="hover-buy" width="8" height="8" fill="var(--series-buy)" stroke="var(--surface)" stroke-width="2" visibility="hidden"/>`;
  g += `<rect id="hover-rent" width="8" height="8" fill="var(--series-rent)" stroke="var(--surface)" stroke-width="2" visibility="hidden"/>`;
  g += `<rect id="hit" x="${left}" y="${top}" width="${pw}" height="${ph}" fill="transparent"/>`;

  host.innerHTML =
    `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Line chart of cumulative net cost of buying versus renting over ${horizonYears} years">` +
    `<style>.ax{font:11px Archivo,system-ui,sans-serif;fill:var(--text-muted)}.end-label{font:600 12px Archivo,system-ui,sans-serif;fill:var(--text-secondary)}.end-value{font:11px Archivo,system-ui,sans-serif;fill:var(--text-muted)}.dollar{font:700 14px Archivo,system-ui,sans-serif;paint-order:stroke;stroke:var(--surface);stroke-width:3px}</style>` +
    g +
    `</svg>`;

  attachHover(host.querySelector("svg"), sim, x, y);
}

function attachHover(svg, sim, x, y) {
  const tooltip = document.getElementById("tooltip");
  const crosshair = svg.querySelector("#crosshair");
  const dotBuy = svg.querySelector("#hover-buy");
  const dotRent = svg.querySelector("#hover-rent");
  const hit = svg.querySelector("#hit");

  function toSvgX(evt) {
    const pt = new DOMPoint(evt.clientX, evt.clientY);
    return pt.matrixTransform(svg.getScreenCTM().inverse()).x;
  }

  function show(evt) {
    const sx = toSvgX(evt);
    const { left } = CHART;
    const pw = CHART.w - CHART.left - CHART.right;
    const m = Math.max(
      0,
      Math.min(sim.months, Math.round(((sx - left) / pw) * sim.months)),
    );
    const cx = x(m);
    crosshair.setAttribute("x1", cx);
    crosshair.setAttribute("x2", cx);
    crosshair.removeAttribute("visibility");
    dotBuy.setAttribute("x", cx - 4);
    dotBuy.setAttribute("y", y(sim.buySeries[m]) - 4);
    dotBuy.removeAttribute("visibility");
    dotRent.setAttribute("x", cx - 4);
    dotRent.setAttribute("y", y(sim.rentSeries[m]) - 4);
    dotRent.removeAttribute("visibility");

    const d = sim.detail;
    const diff = sim.rentSeries[m] - sim.buySeries[m];
    // same convention as the breakdown box: money out red with −, money back green unsigned
    const paid = (label, val) =>
      `<div class="tt-row tt-sub"><span>${label}</span><span class="val cost">−${money(val)}</span></div>`;
    const earned = (label, val) =>
      `<div class="tt-row tt-sub"><span>${label}</span><span class="val credit">${money(val)}</span></div>`;
    const headVal = (net) =>
      net < 0
        ? `<span class="val credit">${money(-net)}</span>`
        : `<span class="val cost">−${money(net)}</span>`;
    const inBlackNote = (net) =>
      net < 0
        ? `<div class="tt-row tt-sub tt-black">$&nbsp; You're making money overall</div>`
        : "";

    let buyRows =
      paid("Down payment &amp; closing", sim.upfront) +
      paid("Principal paid", d.principal[m]) +
      paid("Interest paid", d.interest[m]) +
      paid("Tax, insurance &amp; upkeep", d.expenses[m]) +
      earned("Sale proceeds if sold now", d.equity[m]);
    if (d.gainsBuy[m] > 0.5)
      buyRows += earned("Investment gains", d.gainsBuy[m]);
    buyRows += inBlackNote(sim.buySeries[m]);

    let rentRows = paid("Rent paid", d.rentPaid[m]);
    if (d.gainsRent[m] > 0.5)
      rentRows += earned("Investment gains", d.gainsRent[m]);
    rentRows += inBlackNote(sim.rentSeries[m]);

    tooltip.innerHTML =
      `<div class="tt-title">${m === 0 ? "Day one" : "After " + monthsLabel(m)}</div>` +
      `<div class="tt-row tt-head"><span class="tt-key"><span class="dot" style="background:var(--series-buy)"></span>Buying</span>${headVal(sim.buySeries[m])}</div>` +
      buyRows +
      `<div class="tt-row tt-head"><span class="tt-key"><span class="dot" style="background:var(--series-rent)"></span>Renting</span>${headVal(sim.rentSeries[m])}</div>` +
      rentRows +
      `<div class="tt-row tt-verdict"><span class="tt-key">${diff >= 0 ? "Buying ahead by" : "Renting ahead by"}</span><span class="val">${money(Math.abs(diff))}</span></div>`;
    tooltip.hidden = false;
    const tw = tooltip.offsetWidth,
      th = tooltip.offsetHeight;
    let tx;
    let ty = evt.clientY - th - 10;
    if (window.innerWidth <= 640) {
      tx = (window.innerWidth - tw) / 2;
    } else {
      tx = evt.clientX + 14;
      if (tx + tw > window.innerWidth - 8) tx = evt.clientX - tw - 14;
    }
    if (ty < 8) ty = evt.clientY + 16;
    tooltip.style.left = tx + "px";
    tooltip.style.top = ty + "px";
  }

  function hide() {
    tooltip.hidden = true;
    crosshair.setAttribute("visibility", "hidden");
    dotBuy.setAttribute("visibility", "hidden");
    dotRent.setAttribute("visibility", "hidden");
  }

  hit.addEventListener("pointermove", show);
  hit.addEventListener("pointerdown", show);
  hit.addEventListener("pointerleave", hide);
  currentHideHover = hide;
}

let currentHideHover = null;
window.addEventListener(
  "scroll",
  () => {
    if (currentHideHover) currentHideHover();
  },
  { passive: true },
);

/* ------------------------------- rendering ------------------------------- */

function verdictHTML(sim, v) {
  const diff = sim.netRent - sim.netBuy;
  const winner = diff >= 0 ? "Buying" : "Renting";
  const amount = money(Math.abs(diff));
  let breakevenText;
  if (sim.breakevenMonth === null) {
    breakevenText =
      diff >= 0
        ? ""
        : ` Buying never breaks even within ${v.horizon} years under these assumptions.`;
  } else if (sim.breakevenMonth === 0) {
    breakevenText = " Buying is ahead from day one.";
  } else {
    breakevenText = ` Buying breaks even after about ${yearsLabel(sim.breakevenMonth)}.`;
  }
  return (
    `Over <strong>${v.horizon} years</strong>, <strong>${winner.toLowerCase()}</strong> comes out ahead by ` +
    `<span class="amount-good">${amount}</span>.${breakevenText}`
  );
}

function renderVerdict(sim, v) {
  const diff = sim.netRent - sim.netBuy;
  const winner = diff >= 0 ? "Buying" : "Renting";
  let breakevenText;
  if (sim.breakevenMonth === null) {
    breakevenText =
      diff >= 0
        ? ""
        : `Buying never breaks even within ${v.horizon} years under these assumptions.`;
  } else if (sim.breakevenMonth === 0) {
    breakevenText = "Buying is ahead from day one.";
  } else {
    breakevenText = `Buying breaks even after about ${yearsLabel(sim.breakevenMonth)}.`;
  }
  document.getElementById("scenario").textContent =
    `If you buy a ${money(v.price)} home instead of renting at ${money(v.rent)}/mo for ${v.horizon} years:`;
  document.getElementById("verdict-main").innerHTML =
    `${winner} comes out ahead by ${money(Math.abs(diff))}.`;
  document.getElementById("verdict-sub").textContent = breakevenText;
}

function renderTiles(sim) {
  const costTile = (valueId, labelId, net, costLabel, gainLabel) => {
    const value = document.getElementById(valueId);
    const isGain = net < 0;
    value.textContent = money(Math.abs(net));
    value.classList.toggle("gain", isGain);
    value.classList.toggle("cost", !isGain);
    document.getElementById(labelId).textContent = isGain
      ? gainLabel
      : costLabel;
  };
  costTile(
    "tile-buy",
    "label-buy",
    sim.netBuy,
    "Net cost of buying",
    "You make money buying",
  );
  costTile(
    "tile-rent",
    "label-rent",
    sim.netRent,
    "Net cost of renting",
    "You make money renting",
  );
  document.getElementById("tile-monthly").textContent =
    money(sim.monthlyOwnCost) + "/mo";
}

function row(label, val, cls) {
  return `<tr${cls ? ` class="${cls}"` : ""}><td>${label}</td><td>${val}</td></tr>`;
}

function renderTables(sim, v) {
  const t = sim.totals;
  // money leaving your pocket: red with a minus; money coming back: green, no sign
  const paid = (label, val) => row(label, "−" + money(val), "cost");
  const earned = (label, val) => row(label, money(val), "credit");

  let buy =
    paid("Down payment", sim.downAmt) +
    paid("Closing costs", sim.closingCost) +
    paid("Mortgage interest", t.interest) +
    paid("Principal paid", t.principal) +
    paid("Property tax", t.tax) +
    paid("Insurance", t.insurance) +
    paid("Maintenance", t.maintenance);
  if (t.hoa > 0) buy += paid("HOA fees", t.hoa);
  buy += earned(
    "Sale proceeds (after selling costs &amp; payoff)",
    sim.saleProceeds,
  );
  if (sim.gainsBuy > 0.5)
    buy += earned("Investment gains (months owning was cheaper)", sim.gainsBuy);
  document.getElementById("table-buy").innerHTML = buy;

  const rent =
    paid(`Total rent paid (${v.horizon} yrs)`, sim.cumRent) +
    earned(
      "Investment gains (down payment + monthly savings, invested)",
      sim.gainsRent,
    );
  document.getElementById("table-rent").innerHTML = rent;

  const totalRow = (net, costLabel, gainLabel) =>
    net < 0
      ? row(gainLabel, money(-net), "total credit")
      : row(costLabel, "−" + money(net), "total cost");
  document.getElementById("total-buy").innerHTML = totalRow(
    sim.netBuy,
    "Net cost of buying",
    "You make money buying",
  );
  document.getElementById("total-rent").innerHTML = totalRow(
    sim.netRent,
    "Net cost of renting",
    "You make money renting",
  );

  document.getElementById("bd-conclusion").innerHTML = verdictHTML(sim, v);
}

/* ------------------------------ URL state ------------------------------- */

function loadFromUrl() {
  const params = new URLSearchParams(location.search);
  for (const id of INPUT_IDS) {
    if (params.has(id)) {
      const n = parseFloat(params.get(id));
      if (Number.isFinite(n)) document.getElementById(id).value = n;
    }
  }
}

let urlTimer = null;
function saveToUrl(v) {
  clearTimeout(urlTimer);
  urlTimer = setTimeout(() => {
    const params = new URLSearchParams();
    for (const id of INPUT_IDS) {
      const el = document.getElementById(id);
      if (parseFloat(el.value) !== parseFloat(el.defaultValue))
        params.set(id, el.value);
    }
    const qs = params.toString();
    history.replaceState(null, "", qs ? "?" + qs : location.pathname);
  }, 400);
}

/* --------------------------------- main ---------------------------------- */

function update() {
  const v = readInputs();
  const sim = simulate(v);
  renderVerdict(sim, v);
  renderTiles(sim);
  renderChart(sim, v.horizon);
  renderTables(sim, v);
  saveToUrl(v);
}

document.getElementById("calc-form").addEventListener("input", update);
document
  .getElementById("calc-form")
  .addEventListener("submit", (e) => e.preventDefault());
// Scrolling past a focused number input silently changes its value — disable that.
document.getElementById("calc-form").addEventListener(
  "wheel",
  (e) => {
    if (e.target.matches('input[type="number"]')) e.target.blur();
  },
  { passive: true },
);
loadFromUrl();
update();
