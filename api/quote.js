const ALLOWED = { NVDA: 1, AAPL: 1 };

module.exports = async function (req, res) {
  const raw = (req.query && req.query.symbol) || "NVDA";
  const sym = String(raw).toUpperCase().replace(/[^A-Z.]/g, "").slice(0, 8);
  if (!ALLOWED[sym]) return res.status(400).json({ e: "bad_symbol" });

  const url =
    "https://query1.finance.yahoo.com/v8/finance/chart/" +
    encodeURIComponent(sym) +
    "?range=1mo&interval=1d";

  try {
    const r = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
        Accept: "application/json"
      }
    });
    if (!r.ok) return res.status(502).json({ e: "upstream_" + r.status });

    const j = await r.json();
    const out = j && j.chart && j.chart.result && j.chart.result[0];
    if (!out || !out.meta) return res.status(502).json({ e: "no_data" });

    const m = out.meta;
    const q = (out.indicators && out.indicators.quote && out.indicators.quote[0]) || {};
    const closes = (q.close || []).filter(function (x) {
      return typeof x === "number" && isFinite(x);
    });

    const price = typeof m.regularMarketPrice === "number" ? m.regularMarketPrice : closes[closes.length - 1];
    const prev = closes.length > 1 ? closes[closes.length - 2] : price;
    const change = price - prev;
    const changePct = prev ? (change / prev) * 100 : 0;

    res.setHeader("Cache-Control", "s-maxage=60, stale-while-revalidate=300");
    return res.status(200).json({
      symbol: m.symbol || sym,
      name: m.shortName || m.longName || sym,
      currency: m.currency || "USD",
      price: price,
      change: change,
      changePct: changePct,
      dayHigh: m.regularMarketDayHigh,
      dayLow: m.regularMarketDayLow,
      w52High: m.fiftyTwoWeekHigh,
      w52Low: m.fiftyTwoWeekLow,
      volume: m.regularMarketVolume,
      updated: m.regularMarketTime,
      spark: closes.slice(-30)
    });
  } catch (e) {
    return res.status(500).json({ e: String((e && e.message) || e) });
  }
};
