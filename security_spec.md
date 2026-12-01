# Cycle Care — Security Specification & Invariants

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every user profile (`/users/{userId}`) and every subcollection document (`dailyLogs`, `intimacyLogs`, `contraceptionLogs`, `pregnancyTests`, `reminders`) can ONLY be read, created, updated, or deleted by the authenticated user whose `request.auth.uid == userId` and whose email is verified (`request.auth.token.email_verified == true`).
2. **No Public or Cross-User List Queries**: Collection group queries or blanket `list` on `/users` are strictly denied. Subcollection `list` operations enforce `resource.data.userId == request.auth.uid` on every document returned.
3. **Parent Existence (Master Gate)**: No subcollection record (`dailyLogs`, `intimacyLogs`, `contraceptionLogs`, `pregnancyTests`, `reminders`) may be created unless the parent `/users/{userId}` document already exists.
4. **Immutable Ownership & Creation Timestamps**: `uid`, `userId`, and `createdAt` cannot be modified after creation. `createdAt == request.time` on create and `updatedAt == request.time` on update.
5. **Strict Key & Volumetric Boundaries**: Every document enforces `keys().hasAll(...)` and `keys().hasOnly(...)` on create, `diff().affectedKeys().hasOnly(...)` on update, and explicit string `.size()` and array `.size() <= 15` caps to prevent shadow fields and oversized payloads.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Read**: `GET /users/alice/dailyLogs/2026-12-01` with `auth = null`.
2. **Cross-User Read**: `GET /users/alice/intimacyLogs/log1` authenticated as `bob`.
3. **Cross-User List**: `LIST /users/alice/pregnancyTests` authenticated as `bob`.
4. **Unverified Email Write**: `CREATE /users/alice` with `auth.uid = 'alice'` and `email_verified = false`.
5. **Identity Spoofing on Subcollection**: `CREATE /users/alice/dailyLogs/2026-12-01` by `alice` with payload `{ userId: 'bob', ... }`.
6. **Shadow Field Injection**: `CREATE /users/alice` with extra undocumented field `{ isAdmin: true }`.
7. **Orphaned Subcollection Write**: `CREATE /users/alice/reminders/rem1` when `/users/alice` does not exist.
8. **Immutable Field Tampering**: `UPDATE /users/alice/intimacyLogs/log1` attempting to alter `userId` or `createdAt`.
9. **Client Timestamp Forgery**: `CREATE /users/alice/pregnancyTests/t1` with `createdAt` set to a past client timestamp instead of `request.time`.
10. **Path ID Poisoning**: `CREATE /users/alice/dailyLogs/invalid$id..` violating `^[a-zA-Z0-9_\-]+$`.
11. **Oversized String Payload (Denial of Wallet)**: `CREATE /users/alice/dailyLogs/2026-12-01` with `notes` exceeding 4000 characters.
12. **Unbounded Array Injection**: `CREATE /users/alice/dailyLogs/2026-12-01` with `symptoms` containing 25 elements (> 15 cap) or non-string first element.
