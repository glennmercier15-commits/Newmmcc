import assert from "node:assert/strict";
import test from "node:test";
import {
  decryptBuffer,
  decryptText,
  encryptBuffer,
  encryptionKeyFingerprint,
  encryptText,
  isEncryptedBuffer,
} from "./data-encryption";

test("encrypts and decrypts text with authenticated encryption", () => {
  process.env.APP_ENCRYPTION_KEY = "test-only-key-that-is-long-enough";
  const encrypted = encryptText("private project export");
  assert.notEqual(encrypted, "private project export");
  assert.equal(decryptText(encrypted), "private project export");
});

test("encrypts and decrypts binary data", () => {
  process.env.APP_ENCRYPTION_KEY = "test-only-key-that-is-long-enough";
  const input = Buffer.from([0, 1, 2, 255]);
  const encrypted = encryptBuffer(input);
  assert.equal(isEncryptedBuffer(encrypted), true);
  assert.equal(isEncryptedBuffer(Buffer.from("plain-data")), false);
  assert.deepEqual(decryptBuffer(encrypted), input);
});

test("rejects tampered encrypted data, truncated envelopes, and unencrypted buffers", () => {
  process.env.APP_ENCRYPTION_KEY = "test-only-key-that-is-long-enough";
  const encrypted = encryptBuffer(Buffer.from("protected"));
  encrypted[encrypted.length - 1] ^= 1;
  assert.throws(() => decryptBuffer(encrypted));

  assert.throws(
    () => decryptBuffer(Buffer.from("unencrypted payload")),
    /Unsupported or unencrypted data envelope/,
  );
  assert.throws(
    () => decryptBuffer(Buffer.from("beastcc-enc-v1\nshort")),
    /Encrypted data envelope is truncated/,
  );
});

test("enforces minimum encryption key length and produces stable 16-char fingerprint", () => {
  process.env.APP_ENCRYPTION_KEY = "test-only-key-that-is-long-enough";
  const fp = encryptionKeyFingerprint();
  assert.match(fp, /^[a-f0-9]{16}$/);
  assert.equal(encryptionKeyFingerprint(), fp);

  process.env.APP_ENCRYPTION_KEY = "too-short";
  assert.throws(
    () => encryptText("secret"),
    /APP_ENCRYPTION_KEY must be configured with a strong secret/,
  );
  process.env.APP_ENCRYPTION_KEY = "test-only-key-that-is-long-enough";
});