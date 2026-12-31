import assert from "node:assert/strict";
import test from "node:test";
import {
  VOUCH_REWARD_CENTS,
  VOUCH_TOKEN_TTL_MS,
  VouchError,
  getTelegramBotUrl,
  hashImageBuffer,
} from "./vouches.js";

test("vouches constants define expected reward and token TTL", () => {
  assert.equal(VOUCH_REWARD_CENTS, 50);
  assert.equal(VOUCH_TOKEN_TTL_MS, 15 * 60 * 1000);
});

test("hashImageBuffer accepts valid PNG, JPEG, and WEBP image buffers", () => {
  const pngBuffer = Buffer.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x01, 0x02, 0x03,
  ]);
  const jpegBuffer = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  const webpBuffer = Buffer.concat([
    Buffer.from("RIFF", "ascii"),
    Buffer.from([0x24, 0x00, 0x00, 0x00]),
    Buffer.from("WEBP", "ascii"),
    Buffer.from([0x56, 0x50, 0x38, 0x20]),
  ]);

  const pngHash = hashImageBuffer(pngBuffer);
  const jpegHash = hashImageBuffer(jpegBuffer);
  const webpHash = hashImageBuffer(webpBuffer);

  assert.match(pngHash, /^[a-f0-9]{64}$/);
  assert.match(jpegHash, /^[a-f0-9]{64}$/);
  assert.match(webpHash, /^[a-f0-9]{64}$/);
  assert.notEqual(pngHash, jpegHash);
  assert.equal(hashImageBuffer(pngBuffer), pngHash);
});

test("hashImageBuffer rejects empty, oversized, or non-image buffers with VouchError", () => {
  // Empty buffer
  assert.throws(
    () => hashImageBuffer(Buffer.alloc(0)),
    (err: unknown) => err instanceof VouchError && err.code === "INVALID_IMAGE",
  );

  // Invalid magic header (plain text / PDF)
  assert.throws(
    () => hashImageBuffer(Buffer.from("%PDF-1.7 fake image payload", "utf8")),
    (err: unknown) => err instanceof VouchError && err.code === "INVALID_IMAGE",
  );

  // Oversized PNG (> 4 MB)
  const oversizedPng = Buffer.alloc(4 * 1024 * 1024 + 1);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(oversizedPng, 0);
  assert.throws(
    () => hashImageBuffer(oversizedPng),
    (err: unknown) => err instanceof VouchError && err.code === "INVALID_IMAGE",
  );
});

test("getTelegramBotUrl normalizes configured bot username", async () => {
  const originalUsername = process.env.TELEGRAM_BOT_USERNAME;
  try {
    process.env.TELEGRAM_BOT_USERNAME = "@NexusMarketBot";
    const url = await getTelegramBotUrl();
    assert.equal(url, "https://t.me/NexusMarketBot");
  } finally {
    if (originalUsername === undefined) {
      delete process.env.TELEGRAM_BOT_USERNAME;
    } else {
      process.env.TELEGRAM_BOT_USERNAME = originalUsername;
    }
  }
});
