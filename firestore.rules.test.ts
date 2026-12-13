/**
 * KasArisan Firestore Security Rules - Dirty Dozen Adversarial Verification Matrix
 *
 * Documents and verifies expected ALLOW / PERMISSION_DENIED outcomes for all
 * collections declared in firebase-blueprint.json against firestore.rules.
 */

export interface DirtyDozenCase {
  id: string;
  collection:
    | 'system_config'
    | 'allowed_users'
    | 'access_requests'
    | 'arisan_admin'
    | 'arisan_public'
    | 'member_ledgers'
    | 'kas_expenses'
    | 'test';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  actor: 'unauthenticated' | 'member' | 'otherUser' | 'admin';
  docId: string;
  payload?: Record<string, unknown>;
  expected: 'ALLOW' | 'PERMISSION_DENIED';
  mitigatingRule: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 'DD-01-unauthenticated-read-directory',
    collection: 'arisan_public',
    operation: 'get',
    actor: 'unauthenticated',
    docId: 'directory',
    expected: 'PERMISSION_DENIED',
    mitigatingRule: 'isApprovedUser() requires request.auth != null',
  },
  {
    id: 'DD-02-self-approved-access-request',
    collection: 'access_requests',
    operation: 'create',
    actor: 'member',
    docId: 'memberUid',
    payload: {
      uid: 'memberUid',
      username: 'ratna',
      memberName: 'Ratna Dewi',
      whatsapp: '6281234567890',
      note: 'Approve me',
      status: 'approved',
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
    mitigatingRule: "incoming().status == 'pending' on access_requests create",
  },
  {
    id: 'DD-03-non-admin-allowed-users-write',
    collection: 'allowed_users',
    operation: 'create',
    actor: 'member',
    docId: 'memberUid',
    payload: {
      uid: 'memberUid',
      username: 'ratna',
      displayName: 'Ratna Dewi',
      whatsapp: '6281234567890',
      memberId: '',
      role: 'admin',
      aktif: true,
      note: '',
      addedByUid: 'memberUid',
      addedByUsername: 'ratna',
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
    mitigatingRule: 'Requires isAdmin() once /system_config/bootstrap exists',
  },
  {
    id: 'DD-04-cross-user-member-ledger-read',
    collection: 'member_ledgers',
    operation: 'get',
    actor: 'member',
    docId: 'otherMemberUid',
    expected: 'PERMISSION_DENIED',
    mitigatingRule: 'allow get restricts member_ledgers to userId == request.auth.uid || isAdmin()',
  },
  {
    id: 'DD-05-member-read-full-admin-state',
    collection: 'arisan_admin',
    operation: 'get',
    actor: 'member',
    docId: 'state',
    expected: 'PERMISSION_DENIED',
    mitigatingRule: 'arisan_admin allows get/write only for isAdmin()',
  },
  {
    id: 'DD-06-shadow-ghost-field-on-request',
    collection: 'access_requests',
    operation: 'create',
    actor: 'member',
    docId: 'memberUid',
    payload: {
      uid: 'memberUid',
      username: 'ratna',
      memberName: 'Ratna Dewi',
      whatsapp: '6281234567890',
      note: '',
      status: 'pending',
      isAdmin: true,
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
    mitigatingRule: 'isValidAccessRequest enforces keys().hasOnly(...)',
  },
  {
    id: 'DD-07-username-spoof-on-request',
    collection: 'access_requests',
    operation: 'create',
    actor: 'member',
    docId: 'memberUid',
    payload: {
      uid: 'memberUid',
      username: 'other_user',
      memberName: 'Ratna Dewi',
      whatsapp: '6281234567890',
      note: '',
      status: 'pending',
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
    mitigatingRule: "request.auth.token.email.lower() == incoming().username + '@kasarisan.app'",
  },
  {
    id: 'DD-08-missing-whatsapp-on-request',
    collection: 'access_requests',
    operation: 'create',
    actor: 'member',
    docId: 'memberUid',
    payload: {
      uid: 'memberUid',
      username: 'ratna',
      memberName: 'Ratna Dewi',
      whatsapp: '123',
      note: '',
      status: 'pending',
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
    mitigatingRule: "data.whatsapp.matches('^[0-9]{9,20}$')",
  },
  {
    id: 'DD-09-member-self-escalate-role',
    collection: 'allowed_users',
    operation: 'update',
    actor: 'member',
    docId: 'memberUid',
    payload: {
      role: 'admin',
      updatedAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
    mitigatingRule: 'allowed_users allow update restricted strictly to isAdmin()',
  },
  {
    id: 'DD-10-delete-primary-admin',
    collection: 'allowed_users',
    operation: 'delete',
    actor: 'admin',
    docId: 'primaryAdminUid',
    expected: 'PERMISSION_DENIED',
    mitigatingRule: '!isPrimaryAdmin(userId) protects bootstrapped primary admin',
  },
  {
    id: 'DD-11-double-bootstrap-claim',
    collection: 'system_config',
    operation: 'create',
    actor: 'otherUser',
    docId: 'bootstrap',
    payload: {
      claimed: true,
      adminUid: 'otherUser',
      adminUsername: 'attacker',
      claimedAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
    mitigatingRule: '!exists(/databases/$(database)/documents/system_config/bootstrap)',
  },
  {
    id: 'DD-12-list-all-member-ledgers-as-member',
    collection: 'member_ledgers',
    operation: 'list',
    actor: 'member',
    docId: '',
    expected: 'PERMISSION_DENIED',
    mitigatingRule: 'member_ledgers allow list restricted to isAdmin()',
  },
  {
    id: 'DD-13-member-create-kas-expense',
    collection: 'kas_expenses',
    operation: 'create',
    actor: 'member',
    docId: 'exp_001',
    payload: {
      id: 'exp_001',
      tanggal: '2026-12-13',
      nominal: 50000,
      keterangan: 'Beli snack arisan',
      notaDataUrl: '',
      notaFileName: '',
      createdByUid: 'memberUid',
      createdByUsername: 'ratna',
      createdByName: 'Ratna Dewi',
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
    mitigatingRule: 'kas_expenses allow create, update, delete restricted strictly to isAdmin()',
  },
  {
    id: 'DD-14-admin-create-kas-expense-empty-keterangan',
    collection: 'kas_expenses',
    operation: 'create',
    actor: 'admin',
    docId: 'exp_002',
    payload: {
      id: 'exp_002',
      tanggal: '2026-12-13',
      nominal: 50000,
      keterangan: '',
      notaDataUrl: '',
      notaFileName: '',
      createdByUid: 'adminUid',
      createdByUsername: 'admin',
      createdByName: 'Admin',
      createdAt: 'REQUEST_TIME',
      updatedAt: 'REQUEST_TIME',
    },
    expected: 'PERMISSION_DENIED',
    mitigatingRule: 'isValidKasExpense enforces keterangan.size() >= 3 && keterangan.size() <= 300',
  },
  {
    id: 'DD-15-member-delete-kas-expense',
    collection: 'kas_expenses',
    operation: 'delete',
    actor: 'member',
    docId: 'exp_001',
    expected: 'PERMISSION_DENIED',
    mitigatingRule: 'kas_expenses allow delete restricted strictly to isAdmin()',
  },
];
