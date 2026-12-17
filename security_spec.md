# TakeHealth FitDesk (Wellness_OS) & AFit Health Cloud Sync — Security Specification (Phase 0 TDD)

## 1. Core Data Invariants
1. **Verified Identity Only**: All writes across every collection require `request.auth != null && request.auth.token.email_verified == true`. Bootstrapped admin emails (`ravoltng@gmail.com`, `joelyahaya7@gmail.com`) MUST also require `email_verified == true`.
2. **Zero Self-Role Escalation**: Non-admin users self-registering in `workspaceUsers/{uid}` may ONLY create a document matching their own `uid` and verified `email` with `role == 'member'`. Non-admins can NEVER modify `role` or `assignedPages`.
3. **PII Isolation**: `workspaceUsers`, `members`, `cycles`, `attendance`, `workouts`, `metrics`, and `achievements` are strictly readable ONLY by TakeHealth staff/admins or the owning verified client (`email == request.auth.token.email`). Public coach bios live in non-PII `coachProfiles`.
4. **Action-Based Updates & Terminal State Protection**: Every `allow update` validates `isValid[Entity](incoming())`, protects immutable keys (`id`, `createdAt`, `memberId`, `ownerUid`), requires `updatedAt == request.time`, and restricts non-staff updates to explicit allowlisted fields (`completed` on workouts, `read` on notifications, `ownershipStatus` from `pending_review` -> `confirmed`/`rejected` on AFit records).
5. **Append-Only Audit Trails**: `auditLogs`, `inventoryMovements`, and `afitSyncLogs` strictly deny all client `update` operations (`allow update: if false;`) and restrict `delete` to admins only.
6. **AFit Ownership & Consistency**: `afitConnections`, `afitRecords`, and `afitSyncLogs` allow read access (`get`/`list`) for the owning user (`ownerUid == request.auth.uid`) or verified TakeHealth staff (`isStaff()`), while writes enforce `ownerUid == request.auth.uid`, immutable measurements after creation, and parent connection existence on sync log creation.

## 2. The "Dirty Dozen" Adversarial Payloads (All MUST return PERMISSION_DENIED)
1. **Self-Role Escalation**: A non-admin user creating `/workspaceUsers/{theirUid}` with `{ role: "super_admin", ... }`.
2. **Role Tampering on Update**: A member updating their own `/workspaceUsers/{uid}` to change `role` or `assignedPages`.
3. **Cross-Member PII Scraping**: A member executing `get` or `list` on `/members` or `/attendance` without matching `memberEmail == request.auth.token.email`.
4. **Shadow Field Injection ("Ghost Field")**: Sending a valid `members` or `afitConnections` payload plus `{ isAdmin: true }`.
5. **Unverified Email Admin Spoof**: Attempting read/write with `email: "Ravoltng@gmail.com"` and `email_verified: false`.
6. **ID Poisoning**: Creating `/members/bad$id!` or a 200-character document ID.
7. **Client Timestamp Tampering**: Creating any document with a backdated `createdAt` instead of `request.time`.
8. **Unauthorized Plan / Pricing Mutation**: A non-admin attempting to create or modify `/plans/{planId}`.
9. **Member Tampering With Subscription Days**: A member trying to update `currentPlanId` or `status` on `/members/{memberId}`.
10. **Append-Only Audit Log Tampering**: Updating or deleting an `/auditLogs/{id}`, `/inventoryMovements/{id}`, or `/afitSyncLogs/{id}` record as a non-admin.
11. **AFit Measurement Mutation & Terminal Re-opening**: Updating `weightKg` on `/afitRecords/{id}` or changing `ownershipStatus` from `'confirmed'` back to `'pending_review'`.
12. **Unbounded Array Poisoning**: Creating `/workspaceUsers` or `/afitConnections` with 500 elements in an array field.
