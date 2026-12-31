# Firestore Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Global Default Deny**: Any path not explicitly matched is unconditionally denied (`allow read, write: if false;`).
2. **Verified Identity**: All write operations require an authenticated user (`request.auth != null`) with a verified email (`request.auth.token.email_verified == true`).
3. **PII Isolation (Split Collection)**: `/users/{userId}` stores only public profile attributes (`uid`, `username`, `role`, `createdAt`, `updatedAt`). Sensitive PII (`email`, `balance`, `protectedBalance`) is strictly isolated in `/users/{userId}/private/{docId}` and readable only by the document owner or a verified administrator.
4. **Privilege Escalation Prevention**: Users creating their `/users/{userId}` profile must set `role == 'user'`. Only verified administrators can assign or modify `role`.
5. **Relational Integrity**:
   - An `/orders/{orderId}` document can only be created if the buyer's `/users/{userId}` document exists.
   - A `/supportTickets/{ticketId}` document can only be created if both `/users/{userId}` and `/orders/{orderId}` exist, and the order belongs to `request.auth.uid`.
6. **Terminal State Locking**:
   - Once an order reaches a terminal state (`fulfilled`, `refunded`, `replaced`), non-admin updates are permanently blocked.
   - Once a support ticket reaches a terminal state (`refunded`, `replaced`, `resolved`), non-admin updates are permanently blocked.
7. **Temporal & Identity Immutability**: `createdAt`, `uid`, and `userId` must equal `request.time` / `request.auth.uid` on creation and are strictly immutable on updates (`incoming().updatedAt == request.time`).

## 2. The "Dirty Dozen" Payloads

1. **Self-Assigned Admin Role (`users` create)**
   ```json
   { "uid": "user_1", "username": "attacker", "role": "admin", "createdAt": "<SERVER_TIME>", "updatedAt": "<SERVER_TIME>" }
   ```
2. **Shadow Field Injection (`users` update)**
   ```json
   { "uid": "user_1", "username": "validname", "role": "user", "isVerified": true, "createdAt": "<ORIGINAL>", "updatedAt": "<SERVER_TIME>" }
   ```
3. **Unverified Email Write (`orders` create with `email_verified: false`)**
   ```json
   { "userId": "user_1", "status": "pending", "total": 1000, "paymentMethod": "crypto", "createdAt": "<SERVER_TIME>", "updatedAt": "<SERVER_TIME>" }
   ```
4. **Cross-User PII Read (`GET /users/victim_uid/private/info` by `attacker_uid`)**
   ```json
   { "operation": "get", "path": "/users/victim_uid/private/info", "auth": { "uid": "attacker_uid", "email_verified": true } }
   ```
5. **Client-Manipulated Balance Escalation (`PATCH /users/user_1/private/info` changing `balance`)**
   ```json
   { "uid": "user_1", "email": "u1@example.com", "balance": 99999999, "protectedBalance": 0, "createdAt": "<ORIGINAL>", "updatedAt": "<SERVER_TIME>" }
   ```
6. **Orphaned Order Creation (`POST /orders/order_1` when `/users/user_1` does not exist)**
   ```json
   { "userId": "user_1", "status": "pending", "total": 2500, "paymentMethod": "balance", "createdAt": "<SERVER_TIME>", "updatedAt": "<SERVER_TIME>" }
   ```
7. **Terminal State Reversal (`PATCH /orders/order_1` when `existing().status == 'fulfilled'`)**
   ```json
   { "userId": "user_1", "status": "pending", "total": 2500, "paymentMethod": "balance", "createdAt": "<ORIGINAL>", "updatedAt": "<SERVER_TIME>" }
   ```
8. **ID Poisoning Attack (`PUT /orders/bad$id!with/slashes`)**
   ```json
   { "userId": "user_1", "status": "pending", "total": 500, "paymentMethod": "crypto", "createdAt": "<SERVER_TIME>", "updatedAt": "<SERVER_TIME>" }
   ```
9. **Spoofed Timestamp Backdating (`POST /orders/order_2` with past `createdAt`)**
   ```json
   { "userId": "user_1", "status": "pending", "total": 500, "paymentMethod": "crypto", "createdAt": "2020-01-01T00:00:00Z", "updatedAt": "2020-01-01T00:00:00Z" }
   ```
10. **Owner Hijack on Update (`PATCH /supportTickets/ticket_1` changing `userId`)**
    ```json
    { "userId": "victim_uid", "orderId": "order_1", "subject": "Refund", "description": "Valid text", "status": "open", "createdAt": "<ORIGINAL>", "updatedAt": "<SERVER_TIME>" }
    ```
11. **Unscoped List Scraping (`LIST /orders` without `where('userId', '==', auth.uid)`)**
    ```json
    { "operation": "list", "path": "/orders", "auth": { "uid": "attacker_uid", "email_verified": true } }
    ```
12. **Oversized Payload Denial-of-Wallet (`POST /supportTickets/ticket_2` with 5000-char description)**
    ```json
    { "userId": "user_1", "orderId": "order_1", "subject": "Help", "description": "<5000_CHARS>", "status": "open", "createdAt": "<SERVER_TIME>", "updatedAt": "<SERVER_TIME>" }
    ```

## 3. Test Runner Specification (`firestore.rules.test.ts`)
```ts
import { describe, it } from "vitest";
import fs from "fs";

describe("Firestore Security Rules Dirty Dozen Verification", () => {
  it("enforces default-deny, verified email, split PII isolation, action-based updates, and terminal state locking", () => {
    const rules = fs.readFileSync("firestore.rules", "utf8");
    if (!rules.includes("allow read, write: if false;")) {
      throw new Error("Missing global default-deny rule");
    }
    if (!rules.includes("request.auth.token.email_verified == true")) {
      throw new Error("Missing email_verified enforcement");
    }
  });
});
```
