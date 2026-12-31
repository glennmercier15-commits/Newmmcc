const NOWPAYMENTS_API_BASE = "https://api.nowpayments.io/v1";
import { createHmac, timingSafeEqual } from "crypto";

export const DEFAULT_CRYPTO_CURRENCIES: string[] = [
  "btc",
  "eth",
  "ltc",
  "usdttrc20",
  "usdterc20",
  "sol",
  "trx",
  "doge",
  "bnb",
  "xmr",
  "bch",
];

function getApiKey(): string | null {
  return process.env.NOWPAYMENTS_API_KEY || null;
}

export interface NowPaymentsInvoice {
  id: string;
  url: string;
  status?: string;
  price_amount?: number;
  price_currency?: string;
  [key: string]: any;
}

export interface NowPaymentsPayment {
  payment_id: number | string;
  payment_status: string;
  pay_address: string;
  pay_amount: number | string;
  pay_currency: string;
  price_amount: number | string;
  price_currency: string;
  network?: string;
  payin_extra_id?: string | null;
  expiration_estimate_date?: string;
  [key: string]: any;
}

export async function getNowPaymentsCurrencies(): Promise<string[]> {
  const apiKey = getApiKey();
  if (!apiKey) {
    return DEFAULT_CRYPTO_CURRENCIES;
  }

  try {
    const response = await fetch(`${NOWPAYMENTS_API_BASE}/currencies`, {
      headers: { "x-api-key": apiKey },
    });
    if (!response.ok) {
      const errorText = await response.text();
      console.warn(`[nowpayments] currencies error: ${response.status} - ${errorText}; using fallback list`);
      return DEFAULT_CRYPTO_CURRENCIES;
    }

    const data = await response.json();
    const currencies = Array.isArray(data) ? data : data.currencies;
    if (!Array.isArray(currencies)) return DEFAULT_CRYPTO_CURRENCIES;
    const list = currencies
      .map((entry: unknown) => typeof entry === "string" ? entry : (entry as any)?.code ?? (entry as any)?.currency)
      .filter((currency: unknown): currency is string => typeof currency === "string" && currency.length > 0)
      .map((currency: string) => currency.toLowerCase());
    return list.length > 0 ? list : DEFAULT_CRYPTO_CURRENCIES;
  } catch (err) {
    console.warn("[nowpayments] failed to fetch currencies, using default list:", err);
    return DEFAULT_CRYPTO_CURRENCIES;
  }
}

export async function createNowPaymentsPayment(params: {
  amount: number;       // in USD
  payCurrency: string;
  orderId?: string;
  ipnCallbackUrl?: string;
}): Promise<NowPaymentsPayment> {
  const apiKey = getApiKey();

  // If no API key is provided, simulate a sandbox crypto invoice
  if (!apiKey) {
    const mockId = Math.floor(100000000 + Math.random() * 900000000);
    const mockAddresses: Record<string, string> = {
      btc: "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh",
      eth: "0x71C839556CB03E79aFA3564e565985b1E6955a6B",
      ltc: "LTC1qw508d6qejxtdg4y5r3zarvary0c5xw7k3pt4e7",
      sol: "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM",
      usdttrc20: "TXx1992kjdskla923kjsd923jksda91230",
    };
    const payAddress = mockAddresses[params.payCurrency.toLowerCase()] || "0x71C839556CB03E79aFA3564e565985b1E6955a6B";
    const coinRates: Record<string, number> = {
      btc: 0.000015,
      eth: 0.00038,
      ltc: 0.012,
      sol: 0.007,
      usdttrc20: 1,
      usdterc20: 1,
    };
    const rate = coinRates[params.payCurrency.toLowerCase()] || 1;
    return {
      payment_id: mockId,
      payment_status: "waiting",
      pay_address: payAddress,
      pay_amount: (params.amount * rate).toFixed(6),
      pay_currency: params.payCurrency.toLowerCase(),
      price_amount: params.amount,
      price_currency: "usd",
      order_id: params.orderId || `order-${Date.now()}`,
    };
  }

  const body: Record<string, unknown> = {
    price_amount: params.amount,
    price_currency: "usd",
    pay_currency: params.payCurrency.toLowerCase(),
    order_id: params.orderId || `order-${Date.now()}`,
    order_description: "AnonymousRoad.cc payment",
  };

  if (params.ipnCallbackUrl) body.ipn_callback_url = params.ipnCallbackUrl;

  const response = await fetch(`${NOWPAYMENTS_API_BASE}/payment`, {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("NOWPayments API error:", response.status, errorText);
    throw new Error(`NOWPayments API error: ${response.status} - ${errorText}`);
  }

  const data = await response.json() as NowPaymentsPayment;
  if (!data.payment_id || !data.pay_address || !data.pay_amount || !data.pay_currency) {
    throw new Error("NOWPayments returned incomplete payment instructions");
  }
  return data;
}

export async function getNowPaymentsPayment(paymentId: string): Promise<NowPaymentsPayment> {
  const apiKey = getApiKey();
  if (!apiKey) {
    return {
      payment_id: paymentId,
      payment_status: "waiting",
      pay_address: "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh",
      pay_amount: "0.001",
      pay_currency: "btc",
      price_amount: 10,
      price_currency: "usd",
    };
  }

  const response = await fetch(`${NOWPAYMENTS_API_BASE}/payment/${encodeURIComponent(paymentId)}`, {
    method: "GET",
    headers: { "x-api-key": apiKey },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`NOWPayments payment status error: ${response.status} - ${errorText}`);
  }

  return await response.json() as NowPaymentsPayment;
}

/** Verify the IPN webhook signature (HMAC-SHA512 of sorted JSON body) */
export function verifyNowPaymentsWebhook(body: Record<string, any>, signature: string): boolean {
  const secret = process.env.NOWPAYMENTS_IPN_SECRET;
  if (!secret) return false;

  try {
    const sortedKeys = Object.keys(body).sort();
    const sortedObj: Record<string, any> = {};
    for (const key of sortedKeys) {
      sortedObj[key] = body[key];
    }
    const payload = JSON.stringify(sortedObj);

    const hmac = createHmac("sha512", secret);
    hmac.update(payload);
    const expected = hmac.digest("hex");

    if (expected.length !== signature.length) return false;
    return timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}

/** Maps NOWPayments payment_status to our internal crypto_payments status */
export function mapNowPaymentsStatus(status: string): "pending" | "completed" | "failed" | "expired" | "underpaid" {
  switch (status.toLowerCase()) {
    case "finished":
    case "confirmed":
    case "sending":
      return "completed";
    case "waiting":
      return "pending";
    case "partially_paid":
      return "underpaid";
    case "failed":
    case "refunded":
      return "failed";
    case "expired":
      return "expired";
    default:
      return "pending";
  }
}
