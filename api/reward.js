const PiNetwork = require("pi-backend").default;

const clean = (v) => (v || "").replace(/[^\x20-\x7E]/g, "").trim();

module.exports = async function (req, res) {
  if (req.method !== "POST") return res.status(405).json({ e: "post_only" });

  const uid = req.body && req.body.uid;
  if (!uid) return res.status(400).json({ e: "no_uid" });

  const apiKey = clean(process.env.PI_API_KEY);
  const seed = clean(process.env.PI_WALLET_SEED);
  if (!apiKey) return res.status(500).json({ e: "missing_PI_API_KEY" });
  if (!seed) return res.status(500).json({ e: "missing_PI_WALLET_SEED" });

  try {
    const pi = new PiNetwork(apiKey, seed);

    const paymentId = await pi.createPayment({
      amount: 0.01,
      memo: "AAPL Tracker reward",
      metadata: { product: "aapl_reward" },
      uid: uid
    });

    const txid = await pi.submitPayment(paymentId);
    const done = await pi.completePayment(paymentId, txid);

    return res.status(200).json({
      ok: true,
      paymentId: paymentId,
      txid: txid,
      status: done && done.status
    });
  } catch (e) {
    return res.status(500).json({ e: String((e && e.message) || e) });
  }
};
