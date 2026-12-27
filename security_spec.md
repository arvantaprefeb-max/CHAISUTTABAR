# Chai Sutta Bar — Firestore Security Specification

## 1. Data Invariants
1. **Public Read / Admin Write Catalog**: Customers scan a table QR code without logging in. Therefore `siteSettings`, `categories`, `menuItems`, `offers`, and `musicTracks` allow public reads while every write (`create`, `update`, `delete`) strictly requires a verified admin (`isAdmin()`).
2. **Verified Admin Identity**: Admin access requires `request.auth != null`, `request.auth.token.email_verified == true`, and either the verified owner email (`arvantaprefeb@gmail.com`) or an existing record in `/admins/{request.auth.uid}`.
3. **Strict Schema Enforcement**: Every write validates required/allowed keys (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update), strict types, numeric bounds (`0 <= price <= 100000`), and string length caps matching `firebase-blueprint.json`.
4. **No Shadow Fields or ID Poisoning**: Document IDs must match `^[a-zA-Z0-9_\-]+$` with length `<= 128`. Unlisted fields are rejected.
5. **PII Isolation**: `/admins/{adminUid}` contains admin emails and is readable and writable strictly by verified admins (`isOwner()` for mutations).
6. **Temporal Integrity**: All `updatedAt` / `createdAt` fields must equal `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated menu price tamper**: `UPDATE /menuItems/maggi-plain { price: 1 }` without auth → `PERMISSION_DENIED`.
2. **Unverified email admin spoof**: `CREATE /menuItems/fake` with `email: 'arvantaprefeb@gmail.com'`, `email_verified: false` → `PERMISSION_DENIED`.
3. **Shadow field injection on MenuItem**: Admin `CREATE /menuItems/test { ..., isSuperFree: true }` → `PERMISSION_DENIED`.
4. **ID poisoning with 200-char ID**: Admin `CREATE /categories/aaa...` (len 200) → `PERMISSION_DENIED`.
5. **Negative price exploit**: Admin `UPDATE /menuItems/maggi-plain { price: -50 }` → `PERMISSION_DENIED`.
6. **Oversized string DoW**: Admin `UPDATE /siteSettings/main { tagline: "x".repeat(5000) }` → `PERMISSION_DENIED`.
7. **Client timestamp forgery**: Admin `CREATE /offers/o1 { ..., updatedAt: "2020-01-01" }` → `PERMISSION_DENIED`.
8. **Non-admin reads `/admins`**: Signed-in customer `GET /admins/abc` → `PERMISSION_DENIED`.
9. **Non-owner creates self-admin**: Authenticated non-owner `CREATE /admins/{myUid} { role: 'admin' }` → `PERMISSION_DENIED`.
10. **Invalid category group enum**: Admin `CREATE /categories/c1 { group: 'alcohol' }` → `PERMISSION_DENIED`.
11. **Unbounded addOns array**: Admin `CREATE /categories/c1 { addOns: [1..20] }` → `PERMISSION_DENIED`.
12. **Arbitrary catch-all collection write**: Admin `CREATE /randomCol/doc1 { foo: 'bar' }` → `PERMISSION_DENIED`.
