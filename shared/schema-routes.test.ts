import assert from "node:assert/strict";
import test from "node:test";
import { api, buildUrl } from "./routes.js";
import {
  insertAnnouncementSchema,
  insertCardSchema,
  insertProductSchema,
  insertSupportTicketSchema,
  insertUserSchema,
  insertVariantSchema,
} from "./schema.js";

test("buildUrl substitutes path parameters and preserves unmatched segments", () => {
  assert.equal(buildUrl("/api/products/:id", { id: 42 }), "/api/products/42");
  assert.equal(
    buildUrl("/api/users/:userId/orders/:orderId", { userId: 7, orderId: "ORD-100" }),
    "/api/users/7/orders/ORD-100",
  );
  assert.equal(buildUrl("/api/products"), "/api/products");
  assert.equal(buildUrl("/api/products/:id", { unused: "value" }), "/api/products/:id");
});

test("insertUserSchema and api.auth.register validate email, password length, and terms", () => {
  const validUser = insertUserSchema.safeParse({
    username: "anon-user1",
    email: "buyer@example.com",
  });
  assert.equal(validUser.success, true);

  const invalidEmailUser = insertUserSchema.safeParse({
    username: "anon-user1",
    email: "not-an-email",
  });
  assert.equal(invalidEmailUser.success, false);

  const validRegister = api.auth.register.input.safeParse({
    email: "buyer@example.com",
    password: "StrongPassword123!",
    agreedToTerms: true,
  });
  assert.equal(validRegister.success, true);

  const shortPasswordRegister = api.auth.register.input.safeParse({
    email: "buyer@example.com",
    password: "short",
    agreedToTerms: true,
  });
  assert.equal(shortPasswordRegister.success, false);

  const unacceptedTermsRegister = api.auth.register.input.safeParse({
    email: "buyer@example.com",
    password: "StrongPassword123!",
    agreedToTerms: false,
  });
  assert.equal(unacceptedTermsRegister.success, false);
});

test("marketplace entity schemas validate products, variants, cards, announcements, and tickets", () => {
  const productParsed = insertProductSchema.parse({ name: "Cloud Log Pack" });
  assert.equal(productParsed.name, "Cloud Log Pack");
  assert.equal(productParsed.description, "");
  assert.equal(productParsed.image, "");

  const variantParsed = insertVariantSchema.safeParse({
    productId: 1,
    name: "USA Tier 1",
    price: 1500,
    minQuantity: 1,
  });
  assert.equal(variantParsed.success, true);

  const cardParsed = insertCardSchema.safeParse({
    cardNumber: "4111222233334444",
    maskedCard: "4111********4444",
    expiry: "12/29",
    cvv: "999",
    country: "US",
    price: 1000,
  });
  assert.equal(cardParsed.success, true);

  const announcementParsed = insertAnnouncementSchema.safeParse({
    content: "New stock added!",
    active: true,
  });
  assert.equal(announcementParsed.success, true);

  const ticketParsed = insertSupportTicketSchema.safeParse({
    userId: 5,
    orderId: "ORD-55",
    subject: "Replace",
    description: "Item credentials invalid",
    imageUrl: "https://example.com/proof.png",
  });
  assert.equal(ticketParsed.success, true);
});

test("game and order API route input schemas enforce numeric and enum constraints", () => {
  assert.equal(
    api.orders.create.input.safeParse({
      items: [{ variantId: 10, quantity: 2 }],
    }).success,
    true,
  );
  assert.equal(
    api.orders.create.input.safeParse({
      items: [{ variantId: 10, quantity: 0 }],
    }).success,
    false,
  );

  assert.equal(
    api.games.mines.input.safeParse({
      betAmount: 500,
      difficulty: "extreme",
    }).success,
    true,
  );
  assert.equal(
    api.games.mines.input.safeParse({
      betAmount: 500,
      difficulty: "invalid_mode",
    }).success,
    false,
  );

  assert.equal(api.games.plinko.input.safeParse({ betAmount: 100 }).success, true);
  assert.equal(api.games.plinko.input.safeParse({ betAmount: 0 }).success, false);
  assert.equal(api.games.plinko.input.safeParse({ betAmount: 12.5 }).success, false);
});
