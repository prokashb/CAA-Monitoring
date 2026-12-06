# CAA Desk — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Master Gate Membership**: No non-admin user may read or write any document under `/desks/{deskId}/...` unless `/desks/{deskId}/members/{uid}` exists with `status == 'active'` and the caller has `request.auth.token.email_verified == true`. Revoking a member's status immediately revokes all subcollection access synchronously.
2. **PII Isolation**: User email addresses exist only in `/users/{userId}` and `/desks/{deskId}/memberRequests/{requestId}`. Reads of both paths are strictly restricted to `isOwner(uid) || isAdmin()`. Operational collections (`members`, `dispatchLots`, `shiftLogs`, `handovers`, `excelImports`, `caseChunks`) never expose email addresses.
3. **No Self-Assigned Roles**: Non-admin users cannot create or modify `/admins/{uid}` or `/desks/{deskId}/members/{memberId}`. Access requests in `memberRequests` must be created with `status == 'pending'`.
4. **Immutable Identity & Timestamps**: `deskId`, `createdByUid`/`outgoingByUid`/`importedByUid`, and `createdAt` are immutable after creation. All `createdAt` and `updatedAt` timestamps must strictly equal `request.time`.
5. **Terminal State Locking**: Once a `DispatchLot` or `ShiftHandover` transitions to `status == 'acknowledged'`, non-admin users are strictly forbidden from mutating it.
6. **Atomicity Guarantee**: Creating a `ShiftLog` requires the parent `/desks/{deskId}` document to be updated in the exact same atomic batch (`getAfter(...).data.updatedAt == request.time`).
7. **Strict Key & Size Enforcement**: Every create enforces `keys().hasAll(...) && keys().hasOnly(...)`; every update enforces `isValid[Entity](incoming())` plus action-scoped `affectedKeys().hasOnly(...)`; every string has `.size() <= MAX`; every `CaseChunk.records` list is strictly bounded to `1 <= size <= 100`.
8. **Secure List Queries**: Every `allow list` verifies `resource.data.deskId == deskId` (or `resource.data.uid == request.auth.uid`), preventing unscoped query scraping.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)

1. **Unverified Admin Email Spoof**: Caller with `email: "prokashbarman@gmail.com"` and `email_verified: false` attempting `GET /desks/ranaghat1_bdo_caa`.
2. **Self-Assigned Admin Escalation**: Regular user creating `/admins/{uid}` or `/desks/ranaghat1_bdo_caa/members/{uid}` with `role: "admin"`.
3. **Shadow Ghost Field Injection**: Active member creating a `DispatchLot` with an extra key `isApprovedByDM: true`.
4. **Cross-User PII Harvest**: Non-admin member attempting `GET /users/{otherUid}` or `LIST /users`.
5. **Identity Spoofing on Shift Log**: Member A creating a `ShiftLog` with `createdByUid: "memberB_uid"`.
6. **Client Timestamp Forgery**: Member creating a `ShiftLog` with a backdated client timestamp (`createdAt != request.time`).
7. **Non-Atomic Orphaned Shift Log**: Member creating a `ShiftLog` without updating `/desks/ranaghat1_bdo_caa.updatedAt == request.time` in the same batch.
8. **Terminal State Tampering**: Member updating an already `acknowledged` `DispatchLot` back to `dispatched` or altering `fileCount`.
9. **Value Poisoning on Allowed Key**: Member updating `DispatchLot.remarks` with a 10,000-character string (exceeds `maxLength: 500`) or wrong type (boolean).
10. **ID Poisoning Attack**: Member creating `/desks/ranaghat1_bdo_caa/dispatchLots/{200_char_invalid_id!@#}`.
11. **Unbounded Array Exhaustion**: Member uploading a `CaseChunk` with `records.size() == 250` (exceeds `100` cap) or empty array.
12. **Revoked Member Ghost Access**: Member whose `/desks/ranaghat1_bdo_caa/members/{uid}.status` was set to `'revoked'` attempting to `LIST` or `CREATE` in `shiftLogs` or `dispatchLots`.
