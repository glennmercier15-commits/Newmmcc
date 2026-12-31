import assert from "node:assert/strict";
import test from "node:test";
import { hasRequiredTelegramName } from "./telegram-name-policy";

test("Telegram name requirement needs AnonymousRoad.cc case-insensitively across first and last name", () => {
  assert.equal(hasRequiredTelegramName("anonymousroad.cc", "Buyer"), true);
  assert.equal(hasRequiredTelegramName("buyer", "ANONYMOUSROAD.CC"), true);
  assert.equal(hasRequiredTelegramName("VIP | AnonymousRoad.cc", null), true);
  assert.equal(hasRequiredTelegramName(undefined, "User • anonymousroad.cc"), true);
  assert.equal(hasRequiredTelegramName("AnonymousRoad", "Buyer"), false);
  assert.equal(hasRequiredTelegramName("Buyer", "Customer"), false);
  assert.equal(hasRequiredTelegramName(null, undefined), false);
});