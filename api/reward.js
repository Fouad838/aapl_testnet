const PiNetwork = require("pi-backend").default;
const Stellar = require("stellar-sdk");

const clean = (v) => (v || "").replace(/[^\x20-\x7E]/g, "").trim();

module.exports = async function (req, res) {
  if (req.method !== "POST") return res.status(405).json({ e: "post_only" });

  const uid = req.body && req.body.uid;
  if (!uid) return res.status(400).json({ e: "no_uid" });

  const apiKey = clean(process.env.PI_API_KEY);
  const seed = clean(process.env.PI_WALLET_SEED);
  if (!apiKey) return res.status(500).json({ e: "missing_PI_API_KEY" });
  if (!seed) return res.status(500).json({ e: "missing_PI_WALLET_SEED" });

  const trace = [];
  let walletPub = null;
  try {
    walletPub = Stellar.Keypair.fromSecret(seed).publicKey();
    trace.push("seed_ok");
  } catch (e) {
    return res.status(500).json({ e: "bad_seed: " + e.message, trace: trace });
  }

  let pi;
  try {
    pi = new PiNetwork(apiKey, seed);
    trace.push("ctor_ok");
  } catch (e) {
    return res.status(500).json({ e: "ctor: " + e.message, trace: trace });
  }

  let paymentId;
  try {
    paymentId = await pi.createPayment({
      amount: 0.01,
      memo: "AAPL Tracker reward",
      metadata: { product: "aapl_reward" },
      uid: uid
    });
    trace.push("create_ok");
  } catch (e) {
    return res.status(500).json({
      e: "create: " + (e.message || e),
      trace: trace,
      wallet: walletPub,
      apiStatus: e.response && e.response.status,
      apiData: e.response && e.response.data
    });
  }

  let pay = null;
  try { pay = await pi.getPayment(paymentId); trace.push("get_ok"); }
  catch (e) { trace.push("get_fail: " + (e.message || e)); }

  let txid;
  try {
    txid = await pi.submitPayment(paymentId);
    trace.push("submit_ok");
  } catch (e) {
    return res.status(500).json({
      e: "submit: " + (e.message || e),
      trace: trace,
      wallet: walletPub,
      from: pay && pay.from_address,
      to: pay && pay.to_address,
      network: pay && pay.network,
      paymentId: paymentId
    });
  }

  try {
    const done = await pi.completePayment(paymentId, txid);
    trace.push("complete_ok");
    return res.status(200).json({ ok: true, paymentId: paymentId, txid: txid, status: done && done.status });
  } catch (e) {
    return res.status(500).json({
      e: "complete: " + (e.message || e),
      trace: trace,
      txid: txid,
      apiStatus: e.response && e.response.status,
      apiData: e.response && e.response.data
    });
  }
};

{
  "name": "aapl-testnet",
  "private": true,
  "version": "1.0.0",
  "dependencies": {
    "pi-backend": "^0.1.3",
    "stellar-sdk": "^10.4.1"
  }
}
