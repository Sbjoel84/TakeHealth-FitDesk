import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  deleteField
} from 'firebase/firestore';
import {
  AFitBodyCompositionRecord,
  AFitDeviceConnection,
  AFitSyncLogEntry
} from '../types';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType
} from './firebaseClient';

const CONNECTIONS_COL = 'afitConnections';
const RECORDS_COL = 'afitRecords';
const SYNC_LOGS_COL = 'afitSyncLogs';

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned.length > 0 ? cleaned : `id_${Date.now()}`;
}

function truncateStr(val: string | undefined, maxLen: number): string | undefined {
  if (val === undefined) return undefined;
  return val.slice(0, maxLen);
}

function clampList<T>(arr: T[] | undefined, maxLen = 20): T[] {
  if (!Array.isArray(arr)) return [];
  return arr.slice(0, maxLen);
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export function buildConnectionDocId(ownerUid: string, memberId: string): string {
  return sanitizeId(`${ownerUid}_${memberId}`);
}

/**
 * Persists or updates an AFit device connection document in Cloud Firestore,
 * strictly enforcing firebase-blueprint.json bounds & server timestamps.
 */
export async function upsertCloudConnection(
  connection: AFitDeviceConnection
): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in with Google Cloud Sync to save cloud connections.');

  const docId = buildConnectionDocId(uid, connection.memberId);
  const ref = doc(db, CONNECTIONS_COL, docId);
  const path = `${CONNECTIONS_COL}/${docId}`;

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      const payload = stripUndefined({
        ownerUid: sanitizeId(uid),
        memberId: sanitizeId(connection.memberId),
        memberNumber: connection.memberNumber.slice(0, 64),
        platform: connection.platform,
        status: connection.status,
        requestedMetrics: clampList(connection.requestedMetrics, 20),
        grantedMetrics: clampList(connection.grantedMetrics, 20),
        deniedMetrics: clampList(connection.deniedMetrics, 20),
        autoSyncOnOpen: Boolean(connection.autoSyncOnOpen),
        backgroundSyncEnabled: Boolean(connection.backgroundSyncEnabled),
        sharedHouseholdMode: Boolean(connection.sharedHouseholdMode),
        androidCompatibilityStatus: connection.androidCompatibilityStatus,
        connectedAt: truncateStr(connection.connectedAt, 64),
        disconnectedAt: truncateStr(connection.disconnectedAt, 64),
        lastSyncAt: truncateStr(connection.lastSyncAt, 64),
        lastSyncCursor: truncateStr(connection.lastSyncCursor, 64),
        lastSyncStatus: connection.lastSyncStatus,
        lastSyncTrigger: connection.lastSyncTrigger,
        lastErrorCode: truncateStr(connection.lastErrorCode, 64),
        lastErrorMessage: truncateStr(connection.lastErrorMessage, 500),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      await setDoc(ref, payload);
    } else {
      // Update using Action 3 allowed keys (reconnect / disconnect / sync status / prefs)
      const existingData = existingSnap.data();
      const isSyncOnlyUpdate =
        existingData.platform === connection.platform &&
        existingData.connectedAt === connection.connectedAt &&
        existingData.disconnectedAt === connection.disconnectedAt &&
        existingData.lastSyncAt !== connection.lastSyncAt;

      if (isSyncOnlyUpdate) {
        await updateDoc(ref, {
          status: connection.status,
          lastSyncAt: truncateStr(connection.lastSyncAt, 64) ?? deleteField(),
          lastSyncCursor: truncateStr(connection.lastSyncCursor, 64) ?? deleteField(),
          lastSyncStatus: connection.lastSyncStatus ?? deleteField(),
          lastSyncTrigger: connection.lastSyncTrigger ?? deleteField(),
          lastErrorCode: truncateStr(connection.lastErrorCode, 64) ?? deleteField(),
          lastErrorMessage: truncateStr(connection.lastErrorMessage, 500) ?? deleteField(),
          updatedAt: serverTimestamp()
        });
      } else {
        await updateDoc(ref, {
          platform: connection.platform,
          status: connection.status,
          requestedMetrics: clampList(connection.requestedMetrics, 20),
          grantedMetrics: clampList(connection.grantedMetrics, 20),
          deniedMetrics: clampList(connection.deniedMetrics, 20),
          autoSyncOnOpen: Boolean(connection.autoSyncOnOpen),
          backgroundSyncEnabled: Boolean(connection.backgroundSyncEnabled),
          sharedHouseholdMode: Boolean(connection.sharedHouseholdMode),
          connectedAt: truncateStr(connection.connectedAt, 64) ?? deleteField(),
          disconnectedAt: truncateStr(connection.disconnectedAt, 64) ?? deleteField(),
          lastSyncCursor: truncateStr(connection.lastSyncCursor, 64) ?? deleteField(),
          lastErrorCode: truncateStr(connection.lastErrorCode, 64) ?? deleteField(),
          lastErrorMessage: truncateStr(connection.lastErrorMessage, 500) ?? deleteField(),
          updatedAt: serverTimestamp()
        });
      }
    }
    return docId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateCloudConnectionPreferences(
  connection: AFitDeviceConnection
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;

  const docId = buildConnectionDocId(uid, connection.memberId);
  const ref = doc(db, CONNECTIONS_COL, docId);
  const path = `${CONNECTIONS_COL}/${docId}`;

  try {
    const existingSnap = await getDoc(ref);
    if (!existingSnap.exists()) {
      await upsertCloudConnection(connection);
      return;
    }
    await updateDoc(ref, {
      requestedMetrics: clampList(connection.requestedMetrics, 20),
      grantedMetrics: clampList(connection.grantedMetrics, 20),
      deniedMetrics: clampList(connection.deniedMetrics, 20),
      autoSyncOnOpen: Boolean(connection.autoSyncOnOpen),
      backgroundSyncEnabled: Boolean(connection.backgroundSyncEnabled),
      sharedHouseholdMode: Boolean(connection.sharedHouseholdMode),
      androidCompatibilityStatus: connection.androidCompatibilityStatus,
      status: connection.status,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveCloudRecords(
  records: AFitBodyCompositionRecord[]
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || records.length === 0) return;

  for (const rec of records) {
    const docId = sanitizeId(rec.id);
    const ref = doc(db, RECORDS_COL, docId);
    const path = `${RECORDS_COL}/${docId}`;

    const payload = stripUndefined({
      ownerUid: sanitizeId(uid),
      memberId: sanitizeId(rec.memberId),
      memberNumber: rec.memberNumber.slice(0, 64),
      sourcePlatform: rec.sourcePlatform,
      sourceAppName: rec.sourceAppName.slice(0, 120),
      sourceAppIdentifier: truncateStr(rec.sourceAppIdentifier, 160),
      sourceDeviceModel: truncateStr(rec.sourceDeviceModel, 120),
      sourceProfileLabel: truncateStr(rec.sourceProfileLabel, 120),
      measurementMethod: rec.measurementMethod,
      dedupKey: rec.dedupKey.slice(0, 240),
      ownershipStatus: rec.ownershipStatus,
      ambiguityReason: truncateStr(rec.ambiguityReason, 400),
      confirmedByUserId: truncateStr(rec.confirmedByUserId, 128),
      confirmedAt: truncateStr(rec.confirmedAt, 64),
      measuredAt: rec.measuredAt.slice(0, 64),
      measuredTimezoneOffset: truncateStr(rec.measuredTimezoneOffset, 16),
      importedAt: rec.importedAt.slice(0, 64),
      syncLogId: sanitizeId(rec.syncLogId),
      weightKg: rec.weightKg,
      bmi: rec.bmi,
      bodyFatPct: rec.bodyFatPct,
      fatMassKg: rec.fatMassKg,
      leanBodyMassKg: rec.leanBodyMassKg,
      muscleMassKg: rec.muscleMassKg,
      skeletalMuscleMassKg: rec.skeletalMuscleMassKg,
      skeletalMusclePct: rec.skeletalMusclePct,
      bodyWaterPct: rec.bodyWaterPct,
      bodyWaterKg: rec.bodyWaterKg,
      boneMassKg: rec.boneMassKg,
      visceralFatLevel: rec.visceralFatLevel,
      basalMetabolicRateKcal: rec.basalMetabolicRateKcal,
      externalRecordIds: rec.externalRecordIds || {},
      rawUnitAudit: rec.rawUnitAudit || {},
      availableMetrics: clampList(rec.availableMetrics, 20),
      unavailableMetrics: clampList(rec.unavailableMetrics, 20),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    try {
      await setDoc(ref, payload);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
}

export async function updateCloudRecordOwnership(
  recordId: string,
  ownershipStatus: 'confirmed' | 'rejected',
  confirmedByUserId?: string,
  confirmedAt?: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;

  const docId = sanitizeId(recordId);
  const ref = doc(db, RECORDS_COL, docId);
  const path = `${RECORDS_COL}/${docId}`;

  try {
    await updateDoc(ref, {
      ownershipStatus,
      confirmedByUserId: confirmedByUserId ? truncateStr(confirmedByUserId, 128) : deleteField(),
      confirmedAt: confirmedAt ? truncateStr(confirmedAt, 64) : deleteField(),
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function appendCloudSyncLog(
  entry: AFitSyncLogEntry,
  cloudConnectionId: string
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;

  const docId = sanitizeId(entry.id);
  const ref = doc(db, SYNC_LOGS_COL, docId);
  const path = `${SYNC_LOGS_COL}/${docId}`;

  const payload = stripUndefined({
    ownerUid: sanitizeId(uid),
    connectionId: sanitizeId(cloudConnectionId),
    memberId: sanitizeId(entry.memberId),
    memberNumber: entry.memberNumber.slice(0, 64),
    platform: entry.platform,
    syncType: entry.syncType,
    windowStart: entry.windowStart.slice(0, 64),
    windowEnd: entry.windowEnd.slice(0, 64),
    startedAt: entry.startedAt.slice(0, 64),
    completedAt: entry.completedAt.slice(0, 64),
    status: entry.status,
    recordsFetched: Math.max(0, Math.min(5000, entry.recordsFetched)),
    recordsImported: Math.max(0, Math.min(5000, entry.recordsImported)),
    recordsPendingReview: Math.max(0, Math.min(5000, entry.recordsPendingReview)),
    duplicatesSkipped: Math.max(0, Math.min(5000, entry.duplicatesSkipped)),
    invalidSamplesSkipped: Math.max(0, Math.min(5000, entry.invalidSamplesSkipped)),
    metricsSynced: clampList(entry.metricsSynced, 20),
    unavailableMetrics: clampList(entry.unavailableMetrics, 20),
    retryCount: Math.max(0, Math.min(10, entry.retryCount)),
    errorCode: truncateStr(entry.errorCode, 64),
    errorMessage: truncateStr(entry.errorMessage, 500),
    notes: truncateStr(entry.notes, 500),
    createdAt: serverTimestamp()
  });

  try {
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Real-time Cloud Firestore subscription for a member's AFit connection, records, and sync logs.
 * Always gated on authenticated user, scoped with ownerUid, bounded with limit(50), and cleaned up on unmount.
 */
export function subscribeMemberCloudAFitData(params: {
  ownerUid: string;
  memberId: string;
  onConnection: (conn: AFitDeviceConnection | null) => void;
  onRecords: (records: AFitBodyCompositionRecord[]) => void;
  onSyncLogs: (logs: AFitSyncLogEntry[]) => void;
  onError: (err: Error) => void;
}): () => void {
  const { ownerUid, memberId, onConnection, onRecords, onSyncLogs, onError } = params;
  const connDocId = buildConnectionDocId(ownerUid, memberId);
  const connRef = doc(db, CONNECTIONS_COL, connDocId);

  const unsubConn = onSnapshot(
    connRef,
    snap => {
      if (!snap.exists()) {
        onConnection(null);
        return;
      }
      const d = snap.data();
      onConnection({
        id: snap.id,
        userId: d.ownerUid,
        memberId: d.memberId,
        memberNumber: d.memberNumber,
        platform: d.platform,
        status: d.status,
        requestedMetrics: d.requestedMetrics || [],
        grantedMetrics: d.grantedMetrics || [],
        deniedMetrics: d.deniedMetrics || [],
        autoSyncOnOpen: Boolean(d.autoSyncOnOpen),
        backgroundSyncEnabled: Boolean(d.backgroundSyncEnabled),
        sharedHouseholdMode: Boolean(d.sharedHouseholdMode),
        androidCompatibilityStatus: d.androidCompatibilityStatus || 'unverified',
        connectedAt: d.connectedAt,
        disconnectedAt: d.disconnectedAt,
        lastSyncAt: d.lastSyncAt,
        lastSyncCursor: d.lastSyncCursor,
        lastSyncStatus: d.lastSyncStatus,
        lastSyncTrigger: d.lastSyncTrigger,
        lastErrorCode: d.lastErrorCode,
        lastErrorMessage: d.lastErrorMessage,
        updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : new Date().toISOString()
      });
    },
    err => {
      try {
        handleFirestoreError(err, OperationType.GET, `${CONNECTIONS_COL}/${connDocId}`);
      } catch (e) {
        onError(e instanceof Error ? e : new Error(String(e)));
      }
    }
  );

  const recQuery = query(
    collection(db, RECORDS_COL),
    where('ownerUid', '==', ownerUid),
    where('memberId', '==', sanitizeId(memberId)),
    limit(50)
  );

  const unsubRecs = onSnapshot(
    recQuery,
    snap => {
      const items: AFitBodyCompositionRecord[] = snap.docs
        .map(docSnap => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            userId: d.ownerUid,
            memberId: d.memberId,
            memberNumber: d.memberNumber,
            sourcePlatform: d.sourcePlatform,
            sourceAppName: d.sourceAppName,
            sourceAppIdentifier: d.sourceAppIdentifier,
            sourceDeviceModel: d.sourceDeviceModel,
            sourceProfileLabel: d.sourceProfileLabel,
            measurementMethod: d.measurementMethod || 'BIA Estimate',
            externalRecordIds: d.externalRecordIds || {},
            dedupKey: d.dedupKey,
            ownershipStatus: d.ownershipStatus || 'confirmed',
            ambiguityReason: d.ambiguityReason,
            confirmedByUserId: d.confirmedByUserId,
            confirmedAt: d.confirmedAt,
            measuredAt: d.measuredAt,
            measuredTimezoneOffset: d.measuredTimezoneOffset,
            importedAt: d.importedAt,
            syncLogId: d.syncLogId,
            weightKg: d.weightKg,
            bmi: d.bmi,
            bodyFatPct: d.bodyFatPct,
            fatMassKg: d.fatMassKg,
            leanBodyMassKg: d.leanBodyMassKg,
            muscleMassKg: d.muscleMassKg,
            skeletalMuscleMassKg: d.skeletalMuscleMassKg,
            skeletalMusclePct: d.skeletalMusclePct,
            bodyWaterPct: d.bodyWaterPct,
            bodyWaterKg: d.bodyWaterKg,
            boneMassKg: d.boneMassKg,
            visceralFatLevel: d.visceralFatLevel,
            basalMetabolicRateKcal: d.basalMetabolicRateKcal,
            availableMetrics: d.availableMetrics || [],
            unavailableMetrics: d.unavailableMetrics || [],
            rawUnitAudit: d.rawUnitAudit || {}
          } as AFitBodyCompositionRecord;
        })
        .sort((a, b) => b.measuredAt.localeCompare(a.measuredAt));
      onRecords(items);
    },
    err => {
      try {
        handleFirestoreError(err, OperationType.LIST, RECORDS_COL);
      } catch (e) {
        onError(e instanceof Error ? e : new Error(String(e)));
      }
    }
  );

  const logsQuery = query(
    collection(db, SYNC_LOGS_COL),
    where('ownerUid', '==', ownerUid),
    where('memberId', '==', sanitizeId(memberId)),
    limit(30)
  );

  const unsubLogs = onSnapshot(
    logsQuery,
    snap => {
      const items: AFitSyncLogEntry[] = snap.docs
        .map(docSnap => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            connectionId: d.connectionId,
            userId: d.ownerUid,
            memberId: d.memberId,
            memberNumber: d.memberNumber,
            platform: d.platform,
            syncType: d.syncType,
            windowStart: d.windowStart,
            windowEnd: d.windowEnd,
            startedAt: d.startedAt,
            completedAt: d.completedAt,
            status: d.status,
            recordsFetched: d.recordsFetched ?? 0,
            recordsImported: d.recordsImported ?? 0,
            recordsPendingReview: d.recordsPendingReview ?? 0,
            duplicatesSkipped: d.duplicatesSkipped ?? 0,
            invalidSamplesSkipped: d.invalidSamplesSkipped ?? 0,
            metricsSynced: d.metricsSynced || [],
            unavailableMetrics: d.unavailableMetrics || [],
            retryCount: d.retryCount ?? 0,
            errorCode: d.errorCode,
            errorMessage: d.errorMessage,
            notes: d.notes
          } as AFitSyncLogEntry;
        })
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
      onSyncLogs(items);
    },
    err => {
      try {
        handleFirestoreError(err, OperationType.LIST, SYNC_LOGS_COL);
      } catch (e) {
        onError(e instanceof Error ? e : new Error(String(e)));
      }
    }
  );

  return () => {
    unsubConn();
    unsubRecs();
    unsubLogs();
  };
}

/**
 * One-time read for Staff/Admin (bounded with limit(50)) to fetch a client's confirmed AFit cloud records.
 * Uses admin/owner Firestore rules safely without blanket reads.
 */
export async function fetchMemberCloudRecordsForStaff(
  memberNumber: string
): Promise<AFitBodyCompositionRecord[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];

  try {
    const q = query(
      collection(db, RECORDS_COL),
      where('memberNumber', '==', memberNumber.slice(0, 64)),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map(docSnap => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          userId: d.ownerUid,
          memberId: d.memberId,
          memberNumber: d.memberNumber,
          sourcePlatform: d.sourcePlatform,
          sourceAppName: d.sourceAppName,
          sourceAppIdentifier: d.sourceAppIdentifier,
          sourceDeviceModel: d.sourceDeviceModel,
          sourceProfileLabel: d.sourceProfileLabel,
          measurementMethod: d.measurementMethod || 'BIA Estimate',
          externalRecordIds: d.externalRecordIds || {},
          dedupKey: d.dedupKey,
          ownershipStatus: d.ownershipStatus || 'confirmed',
          ambiguityReason: d.ambiguityReason,
          confirmedByUserId: d.confirmedByUserId,
          confirmedAt: d.confirmedAt,
          measuredAt: d.measuredAt,
          measuredTimezoneOffset: d.measuredTimezoneOffset,
          importedAt: d.importedAt,
          syncLogId: d.syncLogId,
          weightKg: d.weightKg,
          bmi: d.bmi,
          bodyFatPct: d.bodyFatPct,
          fatMassKg: d.fatMassKg,
          leanBodyMassKg: d.leanBodyMassKg,
          muscleMassKg: d.muscleMassKg,
          skeletalMuscleMassKg: d.skeletalMuscleMassKg,
          skeletalMusclePct: d.skeletalMusclePct,
          bodyWaterPct: d.bodyWaterPct,
          bodyWaterKg: d.bodyWaterKg,
          boneMassKg: d.boneMassKg,
          visceralFatLevel: d.visceralFatLevel,
          basalMetabolicRateKcal: d.basalMetabolicRateKcal,
          availableMetrics: d.availableMetrics || [],
          unavailableMetrics: d.unavailableMetrics || [],
          rawUnitAudit: d.rawUnitAudit || {}
        } as AFitBodyCompositionRecord;
      })
      .filter(r => r.ownershipStatus === 'confirmed')
      .sort((a, b) => b.measuredAt.localeCompare(a.measuredAt));
  } catch (error) {
    // Gracefully return empty if signed-in user is not an authorized admin/owner for this member
    console.warn('[AFitCloud] Staff cloud fetch skipped or unauthorized:', error);
    return [];
  }
}

/**
 * Real-time Cloud Firestore subscription for Trainers/Staff to observe a client's
 * confirmed AFit Health body composition records and latest device connection status.
 */
export function subscribeMemberCloudAFitForStaff(params: {
  memberNumber: string;
  onConnection: (conn: AFitDeviceConnection | null) => void;
  onRecords: (records: AFitBodyCompositionRecord[]) => void;
  onError?: (err: Error) => void;
}): () => void {
  const { memberNumber, onConnection, onRecords, onError } = params;
  const uid = auth.currentUser?.uid;
  if (!uid || !memberNumber) {
    onConnection(null);
    onRecords([]);
    return () => {};
  }

  const normalizedMemberNumber = memberNumber.slice(0, 64);

  const connQuery = query(
    collection(db, CONNECTIONS_COL),
    where('memberNumber', '==', normalizedMemberNumber),
    limit(5)
  );

  const unsubConn = onSnapshot(
    connQuery,
    snap => {
      if (snap.empty) {
        onConnection(null);
        return;
      }
      const docs = snap.docs
        .map(docSnap => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            userId: d.ownerUid,
            memberId: d.memberId,
            memberNumber: d.memberNumber,
            platform: d.platform,
            status: d.status,
            requestedMetrics: d.requestedMetrics || [],
            grantedMetrics: d.grantedMetrics || [],
            deniedMetrics: d.deniedMetrics || [],
            autoSyncOnOpen: Boolean(d.autoSyncOnOpen),
            backgroundSyncEnabled: Boolean(d.backgroundSyncEnabled),
            sharedHouseholdMode: Boolean(d.sharedHouseholdMode),
            androidCompatibilityStatus: d.androidCompatibilityStatus || 'unverified',
            connectedAt: d.connectedAt,
            disconnectedAt: d.disconnectedAt,
            lastSyncAt: d.lastSyncAt,
            lastSyncCursor: d.lastSyncCursor,
            lastSyncStatus: d.lastSyncStatus,
            lastSyncTrigger: d.lastSyncTrigger,
            lastErrorCode: d.lastErrorCode,
            lastErrorMessage: d.lastErrorMessage,
            updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : new Date().toISOString()
          } as AFitDeviceConnection;
        })
        .sort((a, b) => (b.lastSyncAt || '').localeCompare(a.lastSyncAt || ''));

      onConnection(docs[0] || null);
    },
    err => {
      console.warn('[AFitCloud] Staff connection subscription error:', err.message);
      onError?.(err);
    }
  );

  const recQuery = query(
    collection(db, RECORDS_COL),
    where('memberNumber', '==', normalizedMemberNumber),
    limit(50)
  );

  const unsubRecs = onSnapshot(
    recQuery,
    snap => {
      const items = snap.docs
        .map(docSnap => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            userId: d.ownerUid,
            memberId: d.memberId,
            memberNumber: d.memberNumber,
            sourcePlatform: d.sourcePlatform,
            sourceAppName: d.sourceAppName,
            sourceAppIdentifier: d.sourceAppIdentifier,
            sourceDeviceModel: d.sourceDeviceModel,
            sourceProfileLabel: d.sourceProfileLabel,
            measurementMethod: d.measurementMethod || 'BIA Estimate',
            externalRecordIds: d.externalRecordIds || {},
            dedupKey: d.dedupKey,
            ownershipStatus: d.ownershipStatus || 'confirmed',
            ambiguityReason: d.ambiguityReason,
            confirmedByUserId: d.confirmedByUserId,
            confirmedAt: d.confirmedAt,
            measuredAt: d.measuredAt,
            measuredTimezoneOffset: d.measuredTimezoneOffset,
            importedAt: d.importedAt,
            syncLogId: d.syncLogId,
            weightKg: d.weightKg,
            bmi: d.bmi,
            bodyFatPct: d.bodyFatPct,
            fatMassKg: d.fatMassKg,
            leanBodyMassKg: d.leanBodyMassKg,
            muscleMassKg: d.muscleMassKg,
            skeletalMuscleMassKg: d.skeletalMuscleMassKg,
            skeletalMusclePct: d.skeletalMusclePct,
            bodyWaterPct: d.bodyWaterPct,
            bodyWaterKg: d.bodyWaterKg,
            boneMassKg: d.boneMassKg,
            visceralFatLevel: d.visceralFatLevel,
            basalMetabolicRateKcal: d.basalMetabolicRateKcal,
            availableMetrics: d.availableMetrics || [],
            unavailableMetrics: d.unavailableMetrics || [],
            rawUnitAudit: d.rawUnitAudit || {}
          } as AFitBodyCompositionRecord;
        })
        .filter(r => r.ownershipStatus === 'confirmed')
        .sort((a, b) => b.measuredAt.localeCompare(a.measuredAt));

      onRecords(items);
    },
    err => {
      console.warn('[AFitCloud] Staff records subscription error:', err.message);
      onError?.(err);
    }
  );

  return () => {
    unsubConn();
    unsubRecs();
  };
}

