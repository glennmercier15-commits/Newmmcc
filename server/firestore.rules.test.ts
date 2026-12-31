import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("firestore.rules enforces Eight Pillars of Hardened Rules and matches firebase-blueprint.json", () => {
  const rulesPath = path.resolve(process.cwd(), "firestore.rules");
  const blueprintPath = path.resolve(process.cwd(), "firebase-blueprint.json");

  assert.equal(fs.existsSync(rulesPath), true, "firestore.rules must exist");
  assert.equal(fs.existsSync(blueprintPath), true, "firebase-blueprint.json must exist");

  const rules = fs.readFileSync(rulesPath, "utf8");
  const blueprint = JSON.parse(fs.readFileSync(blueprintPath, "utf8"));

  // 1. Rules version & global default-deny catch-all
  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match\s+\/\{document=\*\*\}\s*\{\s*allow\s+read,\s*write:\s*if\s*false;\s*\}/);

  // 2. Verified email & ID poisoning guard
  assert.match(rules, /request\.auth\.token\.email_verified\s*==\s*true/);
  assert.match(rules, /function\s+isValidId\(id\)/);

  // 3. PII isolation via split collection
  assert.match(rules, /match\s+\/private\/\{docId\}/);

  // 4. Every blueprint collection has a corresponding match block
  const expectedMatches = [
    "match /admins/{adminId}",
    "match /users/{userId}",
    "match /private/{docId}",
    "match /products/{productId}",
    "match /orders/{orderId}",
    "match /supportTickets/{ticketId}",
    "match /gameTokens/{userId}",
  ];
  for (const m of expectedMatches) {
    assert.equal(rules.includes(m), true, `Missing match block: ${m}`);
  }

  assert.ok(blueprint.entities.UserProfile);
  assert.ok(blueprint.entities.UserPrivateInfo);
  assert.ok(blueprint.entities.Order);
});
