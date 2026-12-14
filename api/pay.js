const B = "https://api.minepi.com/v2/payments/";
const K = () => (process.env.PI_API_KEY || "").replace(/[^\x20-\x7E]/g, "").trim();

async function pi(p, m, b) {
  const r = await fetch(B + p, {
    method: m,
    headers: { Authorization: "Key " + K(), "Content-Type": "application/json" },
    body: b ? JSON.stringify(b) : undefined
  });
  const t = await r.text();
  if (!r.ok) throw new Error("pi " + r.status + " " + t);
  return t ? JSON.parse(t) : {};
}

module.exports = async function (req, res) {
  if (req.method !== "POST") return res.status(405).json({ e: "post_only" });
  const b = req.body || {};
  try {
    if (b.action === "approve") {
      const p = await pi(b.paymentId, "GET");
      if (!p.metadata || p.metadata.product !== "aapl_premium") return res.status(400).json({ e: "not_our_payment" });
      await pi(b.paymentId + "/approve", "POST");
      return res.status(200).json({ ok: true });
    }
    if (b.action === "complete") { await pi(b.paymentId + "/complete", "POST", { txid: b.txid }); return res.status(200).json({ ok: true }); }
    if (b.action === "cancel") { await pi(b.paymentId + "/cancel", "POST"); return res.status(200).json({ ok: true }); }
    if (b.action === "incomplete") {
      const t = b.payment && b.payment.transaction && b.payment.transaction.txid;
      if (t) await pi(b.payment.identifier + "/complete", "POST", { txid: t });
      return res.status(200).json({ ok: true });
    }
    return res.status(400).json({ e: "bad_action" });
  } catch (e) {
    return res.status(500).json({ e: String((e && e.message) || e) });
  }
};
