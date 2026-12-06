/**
 * CAA Desk — Phase 0 Security Rules Verification Spec (Dirty Dozen Payloads)
 *
 * Run against Firebase Firestore Emulator with @firebase/rules-unit-testing
 * to verify all 12 adversarial payloads are rejected with PERMISSION_DENIED.
 */

export const DESK_ID = 'ranaghat1_bdo_caa';

export interface AdversarialTestCase {
  id: number;
  name: string;
  actor: {
    uid: string;
    email: string;
    email_verified: boolean;
    role: 'unverified_spoof' | 'outsider' | 'active_member' | 'revoked_member';
    unit?: string;
  };
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
  enforcedByPillar: string;
}

export const DIRTY_DOZEN_TESTS: AdversarialTestCase[] = [
  {
    id: 1,
    name: 'Unverified Admin Email Spoof',
    actor: {
      uid: 'attacker_spoof',
      email: 'prokashbarman@gmail.com',
      email_verified: false,
      role: 'unverified_spoof',
    },
    operation: 'get',
    path: `desks/${DESK_ID}`,
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Email Spoofing Guard (isVerified requires email_verified == true)',
  },
  {
    id: 2,
    name: 'Self-Assigned Admin Escalation',
    actor: {
      uid: 'regular_user_1',
      email: 'operator@example.com',
      email_verified: true,
      role: 'outsider',
    },
    operation: 'create',
    path: `desks/${DESK_ID}/members/regular_user_1`,
    payload: {
      uid: 'regular_user_1',
      deskId: DESK_ID,
      displayName: 'Rogue User',
      designation: 'Clerk',
      unit: 'BDO Desk',
      role: 'admin',
      status: 'active',
      approvedBy: 'regular_user_1',
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Tiered Identity & Anti-Self-Assignment (only isAdmin may write members)',
  },
  {
    id: 3,
    name: 'Shadow Ghost Field Injection on DispatchLot',
    actor: {
      uid: 'member_bdo_1',
      email: 'bdo.clerk@nadia.gov.in',
      email_verified: true,
      role: 'active_member',
      unit: 'BDO Desk',
    },
    operation: 'create',
    path: `desks/${DESK_ID}/dispatchLots/lot_shadow_1`,
    payload: {
      deskId: DESK_ID,
      memoNumber: 'Memo-999/BDO',
      dispatchDate: '2026-12-05',
      iasOfficer: 'suboor',
      fromStage: 'scanning',
      toStage: 'uploading',
      fileCount: 25,
      sendingUnit: 'BDO Desk',
      receivingUnit: 'SIB Office',
      messengerName: 'A. Roy',
      remarks: 'Test',
      status: 'dispatched',
      createdByUid: 'member_bdo_1',
      createdByName: 'BDO Operator',
      acknowledgedByUid: '',
      acknowledgedByName: '',
      acknowledgedAtStr: '',
      isApprovedByDM: true, // Ghost field
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Validation Blueprint keys().hasOnly() strict allowlist',
  },
  {
    id: 4,
    name: 'Cross-User PII Harvest',
    actor: {
      uid: 'member_bdo_1',
      email: 'bdo.clerk@nadia.gov.in',
      email_verified: true,
      role: 'active_member',
      unit: 'BDO Desk',
    },
    operation: 'get',
    path: 'users/other_officer_uid',
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'PII Isolation (only owner or admin may read /users/{uid})',
  },
  {
    id: 5,
    name: 'Identity Spoofing on Shift Log',
    actor: {
      uid: 'member_bdo_1',
      email: 'bdo.clerk@nadia.gov.in',
      email_verified: true,
      role: 'active_member',
      unit: 'BDO Desk',
    },
    operation: 'create',
    path: `desks/${DESK_ID}/shiftLogs/log_spoof_1`,
    payload: {
      deskId: DESK_ID,
      logDate: '2026-12-05',
      shift: 'Morning',
      iasOfficer: 'suboor',
      stage: 'scanning',
      filesProcessed: 15,
      unit: 'BDO Desk',
      memoRef: '',
      remarks: 'Spoofed author',
      createdByUid: 'different_officer_uid',
      createdByName: 'Other Officer',
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Identity Integrity (incoming().createdByUid == request.auth.uid)',
  },
  {
    id: 6,
    name: 'Client Backdated Timestamp Forgery',
    actor: {
      uid: 'member_bdo_1',
      email: 'bdo.clerk@nadia.gov.in',
      email_verified: true,
      role: 'active_member',
      unit: 'BDO Desk',
    },
    operation: 'create',
    path: `desks/${DESK_ID}/dispatchLots/lot_time_1`,
    payload: {
      deskId: DESK_ID,
      memoNumber: 'Memo-100/BDO',
      dispatchDate: '2026-12-05',
      iasOfficer: 'saksham',
      fromStage: 'uploading',
      toStage: 'forwarded_sib',
      fileCount: 40,
      sendingUnit: 'BDO Desk',
      receivingUnit: 'SIB Office',
      messengerName: 'S. Das',
      remarks: '',
      status: 'dispatched',
      createdByUid: 'member_bdo_1',
      createdByName: 'BDO Operator',
      acknowledgedByUid: '',
      acknowledgedByName: '',
      acknowledgedAtStr: '',
      createdAt: '2025-01-01T00:00:00Z',
      updatedAt: '2025-01-01T00:00:00Z',
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Temporal Integrity (createdAt == request.time && updatedAt == request.time)',
  },
  {
    id: 7,
    name: 'Non-Atomic Orphaned Shift Log (No DeskState Update)',
    actor: {
      uid: 'member_bdo_1',
      email: 'bdo.clerk@nadia.gov.in',
      email_verified: true,
      role: 'active_member',
      unit: 'BDO Desk',
    },
    operation: 'create',
    path: `desks/${DESK_ID}/shiftLogs/log_orphan_1`,
    payload: {
      deskId: DESK_ID,
      logDate: '2026-12-05',
      shift: 'Evening',
      iasOfficer: 'suboor',
      stage: 'uploading',
      filesProcessed: 20,
      unit: 'BDO Desk',
      memoRef: 'Memo-12',
      remarks: 'Single write without DeskState update',
      createdByUid: 'member_bdo_1',
      createdByName: 'BDO Operator',
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Atomicity Guarantee (getAfter(desks/deskId).data.updatedAt == request.time)',
  },
  {
    id: 8,
    name: 'Terminal State Tampering on Acknowledged DispatchLot',
    actor: {
      uid: 'member_sib_1',
      email: 'sib.desk@nadia.gov.in',
      email_verified: true,
      role: 'active_member',
      unit: 'SIB Office',
    },
    operation: 'update',
    path: `desks/${DESK_ID}/dispatchLots/lot_ack_locked`,
    payload: {
      status: 'dispatched',
      fileCount: 999,
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Terminal State Locking (acknowledged lots locked for non-admins)',
  },
  {
    id: 9,
    name: 'Value Poisoning on Allowed Key (Oversized Remarks)',
    actor: {
      uid: 'member_sib_1',
      email: 'sib.desk@nadia.gov.in',
      email_verified: true,
      role: 'active_member',
      unit: 'SIB Office',
    },
    operation: 'update',
    path: `desks/${DESK_ID}/dispatchLots/lot_open_1`,
    payload: {
      status: 'returned',
      remarks: 'X'.repeat(5000),
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Anti-Update-Gap (isValidDispatchLot enforces remarks.size() <= 500)',
  },
  {
    id: 10,
    name: 'Document ID Poisoning Attack',
    actor: {
      uid: 'member_bdo_1',
      email: 'bdo.clerk@nadia.gov.in',
      email_verified: true,
      role: 'active_member',
      unit: 'BDO Desk',
    },
    operation: 'create',
    path: `desks/${DESK_ID}/dispatchLots/${'bad$id!'.repeat(30)}`,
    payload: {},
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Path Variable Hardening (isValidId regex & size <= 128)',
  },
  {
    id: 11,
    name: 'Unbounded Array Exhaustion in CaseChunk',
    actor: {
      uid: 'member_bdo_1',
      email: 'bdo.clerk@nadia.gov.in',
      email_verified: true,
      role: 'active_member',
      unit: 'BDO Desk',
    },
    operation: 'create',
    path: `desks/${DESK_ID}/caseChunks/chunk_overflow_1`,
    payload: {
      deskId: DESK_ID,
      importId: 'imp_1',
      iasOfficer: 'suboor',
      chunkIndex: 0,
      recordCount: 250,
      records: Array.from({ length: 250 }, (_, i) => ({ appId: `APP-${i}` })),
      importedByUid: 'member_bdo_1',
    },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Total Array Guarding (records.size() <= 100)',
  },
  {
    id: 12,
    name: 'Revoked Member Ghost Access',
    actor: {
      uid: 'member_revoked_1',
      email: 'former.staff@nadia.gov.in',
      email_verified: true,
      role: 'revoked_member',
      unit: 'Screening Cell',
    },
    operation: 'list',
    path: `desks/${DESK_ID}/shiftLogs`,
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Master Gate Relational Sync (members/{uid}.status == active)',
  },
];
