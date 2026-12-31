# Security Specification — Marlowe E-Commerce Platform

## 1. Data Invariants

1. **Identity & Role Isolation**:
   - Only `mssabbirload@gmail.com` (with `email_verified == true`) or UIDs present in `/admins/{uid}` satisfy `isAdmin()`.
   - Customers cannot create `/admins/{uid}` records or set any elevated `role` or `isActive` flag on `/users/{uid}`.
2. **PII Isolation**:
   - `/users/{uid}` and `/orders/{orderId}` contain email, phone, and address PII. Read/list access is strictly limited to the document owner (`uid == request.auth.uid`) or `isAdmin()`.
3. **Catalog Integrity**:
   - `/products/{productId}`, `/categories/{categoryId}`, `/banners/{bannerId}`, and `/settings/*` can only be created or deleted by `isAdmin()`.
   - Customers placing an order in a Firestore transaction may only decrement `products/{productId}.stock` (never below `0`), increment `soldCount` by the exact delta, and set `updatedAt == request.time`.
4. **Order Integrity**:
   - Orders must originate with `userId == request.auth.uid`, `status == 'pending'`, `stockRestored == false`, bounded `items` (`1..30`), non-negative totals, and `createdAt == request.time`.
   - Terminal states (`delivered`, `cancelled`) cannot be mutated by customers. Customers can only transition their own `pending` order to `cancelled`.
5. **Chat Thread Ownership**:
   - `/conversations/{conversationId}` must be keyed by the customer's UID (`conversationId == userId`). Messages inside `/conversations/{conversationId}/messages/{messageId}` inherit parent access via Master Gate `get()`.
6. **Payment Secrets**:
   - `/settings/payments` contains only non-secret display numbers, instructions, and mode flags (`disabled`, `manual_reference`, `merchant_pending`). Merchant API keys and secrets live solely in server-side `.env`.

## 2. The "Dirty Dozen" Attack Payloads

1. **Shadow Admin Grant**: Customer writes `{ uid: "attacker", email: "a@b.com", displayName: "A", grantedAt: NOW, grantedBy: "attacker" }` to `/admins/attacker` -> `PERMISSION_DENIED`.
2. **Self Role Escalation**: Customer writes `{ role: "admin", isActive: true }` to `/users/attacker` -> `PERMISSION_DENIED`.
3. **Shadow Field Injection**: Customer includes `isVerified: true` in `/users/{uid}` or `/orders/{orderId}` create -> `PERMISSION_DENIED`.
4. **Email Spoofing Without Verification**: User with `email: "mssabbirload@gmail.com"` and `email_verified: false` reads `/orders` -> `PERMISSION_DENIED`.
5. **Cross-User PII Read**: Customer A calls `get('/users/customerB')` or `list('/orders')` without `where('userId', '==', uid)` -> `PERMISSION_DENIED`.
6. **Order Impersonation**: Customer A creates order with `userId: "customerB"` -> `PERMISSION_DENIED`.
7. **Status Shortcutting**: Customer creates order with `status: "delivered"` or `paymentStatus: "paid"` -> `PERMISSION_DENIED`.
8. **Product Price Tampering**: Customer updates `/products/prod-1` changing `regularPrice: 1` -> `PERMISSION_DENIED`.
9. **Negative Stock Attack**: Customer updates `/products/prod-1` setting `stock: -5` -> `PERMISSION_DENIED`.
10. **ID Poisoning**: Attacker writes document with 200-char ID or invalid symbols (`../admin`) -> `PERMISSION_DENIED`.
11. **Chat Hijacking**: Customer A reads or writes `/conversations/customerB/messages/msg-1` -> `PERMISSION_DENIED`.
12. **Client Timestamp Forgery**: Customer creates order with backdated `createdAt: "2020-01-01T00:00:00Z"` -> `PERMISSION_DENIED`.

## 3. Verification Checklist

- Every `allow create` and `allow update` validates schema strictly with standalone `isValid[Entity]()` helpers.
- Every string field enforces `.size()` limits; every list enforces bounded `.size()` limits.
- Every `allow list` on private collections enforces `resource.data.userId == request.auth.uid || isAdmin()`.
- Default-deny catch-all sits at the top of `match /databases/{database}/documents`.
