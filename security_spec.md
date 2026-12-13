# KasArisan Security Specification (Phase 0: Payload-First Security TDD)

## 1. Data Invariants
1. **Authenticated Username Accounts**: Every authenticated read/write against `system_config`, `allowed_users`, `access_requests`, `arisan_admin`, `arisan_public`, and `member_ledgers` requires `request.auth != null` with a valid synthetic username identity (`^[a-z0-9][a-z0-9._\-]{2,31}@kasarisan\.app$`) or bootstrapped admin.
2. **One-Time Atomic Admin Bootstrap**: `/system_config/bootstrap` can only be created once when it does not exist yet, and must atomically create `/allowed_users/{request.auth.uid}` with `role == 'admin'` and `aktif == true` via `existsAfter`/`getAfter`.
3. **Mandatory Member Identity on Registration Request**: Every `/access_requests/{uid}` payload MUST include `username`, `memberName` (`2..100` chars), and `whatsapp` (`^[0-9]{9,20}$`), bound to `uid == request.auth.uid` and `request.auth.token.email.lower() == incoming().username + '@kasarisan.app'`, with `status == 'pending'` on creation.
4. **Strict Role Isolation**:
   - Full operational ledger & settings (`/arisan_admin/state`) are readable/writable **only** by `isAdmin()`.
   - Read-only group summary (`/arisan_public/directory`: member count, names & WhatsApp numbers, group Kas totals, monthly Host schedule) is readable by approved active users (`isApprovedUser()`) and writable only by `isAdmin()`.
   - Personal Mulang-Naro summaries (`/member_ledgers/{userId}`) are readable **only** by the matching account owner (`userId == request.auth.uid`) or `isAdmin()`.
   - Kas expenses (`/kas_expenses/{expenseId}`) are readable by approved active users (`isApprovedUser()`) so members can view cash usage descriptions & optional receipts, and writable/deletable **only** by `isAdmin()`.
5. **Zero Privilege Escalation**: Non-admin users can never create/update/delete `/allowed_users`, `/arisan_admin`, `/arisan_public`, `/member_ledgers`, or `/kas_expenses` (except the one-time un-bootstrapped admin claim), nor read another member's `/member_ledgers/{otherUid}`.
6. **Strict Schema & Server Timestamps**: All collections enforce `keys().hasAll(...)` + `keys().hasOnly(...)`, bounded strings/arrays (including mandatory `keterangan` 3..300 chars and bounded optional image `notaDataUrl` <= 200 KB on `/kas_expenses`), immutable fields (`createdAt`, `uid`, `username`, `adminUid`, `createdByUid`), action-scoped `affectedKeys().hasOnly(...)`, and `request.time` timestamps.
