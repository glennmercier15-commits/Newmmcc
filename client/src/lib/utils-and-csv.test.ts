import assert from "node:assert/strict";
import test from "node:test";
import { formatDate, formatDateTime, formatTime, safeDate } from "./date-utils.js";
import { formatOrdersToCsv } from "./order-csv.js";
import { cn } from "./utils.js";

test("safeDate parses valid Date instances, timestamps, and ISO strings while rejecting invalid values", () => {
  const validDate = new Date("2026-10-30T10:20:30.000Z");
  assert.equal(safeDate(validDate)?.toISOString(), "2026-10-30T10:20:30.000Z");
  assert.equal(safeDate(validDate.getTime())?.toISOString(), "2026-10-30T10:20:30.000Z");
  assert.equal(safeDate("2026-10-30T10:20:30.000Z")?.toISOString(), "2026-10-30T10:20:30.000Z");

  assert.equal(safeDate(new Date("invalid")), null);
  assert.equal(safeDate(Number.NaN), null);
  assert.equal(safeDate(Number.POSITIVE_INFINITY), null);
  assert.equal(safeDate(""), null);
  assert.equal(safeDate("   "), null);
  assert.equal(safeDate("not-a-date"), null);
  assert.equal(safeDate(null), null);
  assert.equal(safeDate(undefined), null);
});

test("formatDate, formatDateTime, and formatTime return formatted strings or fallback on invalid dates", () => {
  const iso = "2026-10-30T15:45:00.000Z";
  assert.notEqual(formatDate(iso), "—");
  assert.notEqual(formatDateTime(iso), "—");
  assert.notEqual(formatTime(iso), "—");

  assert.equal(formatDate(null), "—");
  assert.equal(formatDate("invalid", undefined, "N/A"), "N/A");
  assert.equal(formatDateTime(undefined, undefined, "Unknown"), "Unknown");
  assert.equal(formatTime("", undefined, "No time"), "No time");
});

test("formatOrdersToCsv categorizes Card, ACH, and Log orders and computes paid amounts accurately", () => {
  const csv = formatOrdersToCsv([
    {
      orderId: "CARD-101",
      createdAt: "2026-10-30T01:00:00.000Z",
      status: "fulfilled",
      total: 1500,
      paymentMethod: "Wallet",
      items: [
        {
          itemType: "card",
          quantity: 1,
          price: 1500,
          card: {
            cardNumber: "4111222233334444",
            expiry: "08/28",
            cvv: "123",
            country: "US",
            extras: "ZIP 10001",
          },
        },
      ],
    },
    {
      orderId: "ACH-202",
      createdAt: "2026-10-30T02:00:00.000Z",
      status: "waiting_payment",
      total: 5000,
      paymentMethod: "NOWPayments",
      deliveryContent: "Chase Bank | $2,400",
      items: [],
    },
  ]);

  const lines = csv.trim().split("\n");
  assert.equal(lines.length, 3);
  assert.match(lines[1], /^CARD-101,2026-10-30T01:00:00\.000Z,fulfilled,Card,1,Card,Wallet,15\.00,15\.00,4111222233334444\|08\/28\|123\|US\|ZIP 10001$/);
  // Unpaid status waiting_payment without explicit paidAmount defaults Paid (USD) to 0.00 and quotes comma-containing cells
  assert.match(lines[2], /^ACH-202,2026-10-30T02:00:00\.000Z,waiting_payment,ACH,0,,NOWPayments,50\.00,0\.00,"Chase Bank \| \$2,400"$/);
});

test("cn merges conditional classes and resolves Tailwind utility collisions", () => {
  assert.equal(cn("px-2 py-1", true && "px-4", false && "hidden"), "py-1 px-4");
});
