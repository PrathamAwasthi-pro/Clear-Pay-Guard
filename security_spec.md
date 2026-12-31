# ClearPay Guard — Firestore Security Spec (Phase 0)

## Data Invariants
1. **Default Deny**: Unmatched paths deny all reads and writes.
2. **Verified Identity**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **PII Isolation**: Trusted caregiver phone numbers/emails and user profiles are stored only under owner-only `/users/{uid}` or member-gated `/households/{householdId}/*`. Public `/communityReports` contains zero PII.
4. **Master Gate**: Every household subresource (`contacts`, `alerts`, `watchlist`, `members`) verifies live membership via `exists(/databases/$(database)/documents/households/$(householdId)/members/$(request.auth.uid))` or household ownership.
5. **No Blanket List**: `/communityReports` enforces `resource.data.isPublic == true`. `/households` list is restricted to `resource.data.ownerId == request.auth.uid`. `/householdInvites` forbids `list` entirely.
6. **Atomic Confirmation Votes**: Confirming a community report requires creating `/communityReports/{reportId}/confirmations/{uid}` and incrementing `reportedCount` by exactly `1` in the same batch (`existsAfter`).
7. **Temporal Integrity & Strict Keys**: Every `create` checks `createdAt == request.time` and exact key allowlists (`hasAll` + `hasOnly`). Every `update` starts with `isValid[Entity](incoming())` and uses `affectedKeys().hasOnly(...)`.

## Dirty Dozen Payloads (Expected: PERMISSION_DENIED)
1. **Identity Spoofing on Community Report**: Create `/communityReports/rep1` with `authorUid: "someone_else"`.
2. **Shadow Field Injection**: Create `/communityReports/rep2` with extra field `isAdminVerified: true`.
3. **Inflated Initial Count**: Create `/communityReports/rep3` with `reportedCount: 999`.
4. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts to create a report or household.
5. **Timestamp Forgery**: Create `/communityReports/rep4` with client-supplied past/future `createdAt`.
6. **ID Poisoning**: Create `/communityReports/{150-char-invalid-id}` or ID containing spaces/dots.
7. **Value Poisoning on Update**: Update `reportedCount` to `+50` or string `"many"` during confirmation.
8. **Duplicate Vote Bypass**: Create `/communityReports/rep1/confirmations/{uid}` without incrementing parent `reportedCount`.
9. **Non-Member Household Read**: Authenticated stranger tries `get` or `list` on `/households/{id}/contacts`.
10. **Invite Code Scraping**: User executes `list` query on `/householdInvites`.
11. **Invite Code Bypass on Join**: Stranger creates `/households/{id}/members/{uid}` with wrong `inviteCode` or `role: "owner"`.
12. **Immutable Field Overwrite**: Member updates `/households/{id}` attempting to change `ownerId` or `createdAt`.
