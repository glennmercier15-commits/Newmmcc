import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";
import {
  DEFAULT_CRYPTO_CURRENCIES,
  createNowPaymentsPayment,
  getNowPaymentsCurrencies,
  getNowPaymentsPayment,
  mapNowPaymentsStatus,
  verifyNowPaymentsWebhook,
} from "./nowpayments.js";

test("mapNowPaymentsStatus maps all NOWPayments states to internal statuses", () => {
  assert.equal(mapNowPaymentsStatus("finished"), "completed");
  assert.equal(mapNowPaymentsStatus("CONFIRMED"), "completed");
  assert.equal(mapNowPaymentsStatus("sending"), "completed");
  assert.equal(mapNowPaymentsStatus("waiting"), "pending");
  assert.equal(mapNowPaymentsStatus("partially_paid"), "underpaid");
  assert.equal(mapNowPaymentsStatus("failed"), "failed");
  assert.equal(mapNowPaymentsStatus("refunded"), "failed");
  assert.equal(mapNowPaymentsStatus("expired"), "expired");
  assert.equal(mapNowPaymentsStatus("unknown_future_state"), "pending");
});

test("verifyNowPaymentsWebhook validates HMAC-SHA512 over sorted JSON keys", () => {
  const originalSecret = process.env.NOWPAYMENTS_IPN_SECRET;
  try {
    process.env.NOWPAYMENTS_IPN_SECRET = "test-nowpayments-ipn-secret";
    const unsortedPayload = {
      payment_status: "finished",
      amount: 25,
      order_id: "ORD-99",
    };
    const canonicalPayload = JSON.stringify({
      amount: 25,
      order_id: "ORD-99",
      payment_status: "finished",
    });
    const validSignature = createHmac("sha512", process.env.NOWPAYMENTS_IPN_SECRET)
      .update(canonicalPayload)
      .digest("hex");

    assert.equal(verifyNowPaymentsWebhook(unsortedPayload, validSignature), true);

    // Tampered payload must be rejected
    assert.equal(
      verifyNowPaymentsWebhook({ ...unsortedPayload, amount: 2500 }, validSignature),
      false,
    );

    // Length-mismatched or wrong signature must be rejected
    assert.equal(verifyNowPaymentsWebhook(unsortedPayload, "deadbeef"), false);
    assert.equal(
      verifyNowPaymentsWebhook(
        unsortedPayload,
        validSignature.slice(0, -1) + (validSignature.endsWith("0") ? "1" : "0"),
      ),
      false,
    );

    // Missing secret must reject all webhooks
    delete process.env.NOWPAYMENTS_IPN_SECRET;
    assert.equal(verifyNowPaymentsWebhook(unsortedPayload, validSignature), false);
  } finally {
    if (originalSecret === undefined) {
      delete process.env.NOWPAYMENTS_IPN_SECRET;
    } else {
      process.env.NOWPAYMENTS_IPN_SECRET = originalSecret;
    }
  }
});

test("NOWPayments sandbox fallback functions when NOWPAYMENTS_API_KEY is unset", async () => {
  const originalKey = process.env.NOWPAYMENTS_API_KEY;
  try {
    delete process.env.NOWPAYMENTS_API_KEY;

    const currencies = await getNowPaymentsCurrencies();
    assert.deepEqual(currencies, DEFAULT_CRYPTO_CURRENCIES);

    const btcPayment = await createNowPaymentsPayment({
      amount: 50,
      payCurrency: "BTC",
      orderId: "ORD-BTC-1",
    });
    assert.equal(btcPayment.payment_status, "waiting");
    assert.equal(btcPayment.pay_currency, "btc");
    assert.equal(btcPayment.price_amount, 50);
    assert.equal(btcPayment.price_currency, "usd");
    assert.equal(btcPayment.order_id, "ORD-BTC-1");
    assert.ok(String(btcPayment.pay_address).startsWith("bc1"));

    const statusLookup = await getNowPaymentsPayment("sim-12345");
    assert.equal(statusLookup.payment_id, "sim-12345");
    assert.equal(statusLookup.payment_status, "waiting");
  } finally {
    if (originalKey === undefined) {
      delete process.env.NOWPAYMENTS_API_KEY;
    } else {
      process.env.NOWPAYMENTS_API_KEY = originalKey;
    }
  }
});
