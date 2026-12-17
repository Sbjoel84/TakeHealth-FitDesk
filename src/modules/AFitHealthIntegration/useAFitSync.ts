import { useState, useEffect, useCallback } from 'react';
import { User } from 'firebase/auth';
import { AFIT_INTEGRATION_ENABLED, DEFAULT_REQUESTED_METRICS } from './config';
import { defaultAFitSyncManager, MemberIdentityContext } from './syncManager';
import {
  AFitAdapterAvailability,
  AFitBodyCompositionRecord,
  AFitDeviceConnection,
  AFitMetricKey,
  AFitPlatform,
  AFitSyncLogEntry,
  AndroidCompatibilityStatus
} from './types';
import {
  CLOUD_PROJECT_INFO,
  signInWithGoogleForCloudSync,
  signOutCloudSync,
  subscribeCloudAuth,
  testFirestoreConnection
} from './cloud/firebaseClient';
import {
  appendCloudSyncLog,
  saveCloudRecords,
  subscribeMemberCloudAFitData,
  updateCloudConnectionPreferences,
  updateCloudRecordOwnership,
  upsertCloudConnection
} from './cloud/firestoreRepository';

export interface UseAFitSyncOptions {
  identity: MemberIdentityContext | null;
  onRecordConfirmed?: (record: AFitBodyCompositionRecord) => void;
}

function mergeRecords(
  cloud: AFitBodyCompositionRecord[],
  local: AFitBodyCompositionRecord[]
): AFitBodyCompositionRecord[] {
  const byKey = new Map<string, AFitBodyCompositionRecord>();
  for (const r of local) {
    byKey.set(r.dedupKey || r.id, r);
  }
  for (const r of cloud) {
    byKey.set(r.dedupKey || r.id, r);
  }
  return Array.from(byKey.values()).sort((a, b) => b.measuredAt.localeCompare(a.measuredAt));
}

function mergeLogs(
  cloud: AFitSyncLogEntry[],
  local: AFitSyncLogEntry[]
): AFitSyncLogEntry[] {
  const byId = new Map<string, AFitSyncLogEntry>();
  for (const l of local) byId.set(l.id, l);
  for (const l of cloud) byId.set(l.id, l);
  return Array.from(byId.values()).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
}

export function useAFitSync({ identity, onRecordConfirmed }: UseAFitSyncOptions) {
  const memberId = identity?.memberId || '';

  const [localConnection, setLocalConnection] = useState<AFitDeviceConnection | null>(() =>
    memberId ? defaultAFitSyncManager.getConnection(memberId) : null
  );
  const [localRecords, setLocalRecords] = useState<AFitBodyCompositionRecord[]>(() =>
    memberId ? defaultAFitSyncManager.getRecords(memberId) : []
  );
  const [localSyncLogs, setLocalSyncLogs] = useState<AFitSyncLogEntry[]>(() =>
    memberId ? defaultAFitSyncManager.getSyncLogs(memberId) : []
  );

  // Cloud Firestore real-time state (additive — only active when signed in with Google)
  const [cloudAuthReady, setCloudAuthReady] = useState(false);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [cloudOnline, setCloudOnline] = useState(true);
  const [cloudConnection, setCloudConnection] = useState<AFitDeviceConnection | null>(null);
  const [cloudRecords, setCloudRecords] = useState<AFitBodyCompositionRecord[]>([]);
  const [cloudSyncLogs, setCloudSyncLogs] = useState<AFitSyncLogEntry[]>([]);

  const [availability, setAvailability] = useState<Record<AFitPlatform, AFitAdapterAvailability | null>>({
    ios_healthkit: null,
    android_health_connect: null,
    file_export: { available: true, runtime: 'web' }
  });

  const [isSyncing, setIsSyncing] = useState(false);
  const [isCloudAuthLoading, setIsCloudAuthLoading] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'info' | 'warning' | 'error';
    message: string;
  } | null>(null);

  const reloadFromStore = useCallback(() => {
    if (!memberId) {
      setLocalConnection(null);
      setLocalRecords([]);
      setLocalSyncLogs([]);
      return;
    }
    setLocalConnection(defaultAFitSyncManager.getConnection(memberId));
    setLocalRecords(defaultAFitSyncManager.getRecords(memberId));
    setLocalSyncLogs(defaultAFitSyncManager.getSyncLogs(memberId));
  }, [memberId]);

  useEffect(() => {
    reloadFromStore();
  }, [reloadFromStore]);

  // Boot Firestore connection check & Google Auth readiness gate
  useEffect(() => {
    let mounted = true;
    testFirestoreConnection().then(ok => {
      if (mounted) setCloudOnline(ok);
    });
    const unsubAuth = subscribeCloudAuth(user => {
      if (!mounted) return;
      setCloudUser(user);
      setCloudAuthReady(true);
      if (!user) {
        setCloudConnection(null);
        setCloudRecords([]);
        setCloudSyncLogs([]);
      }
    });
    return () => {
      mounted = false;
      unsubAuth();
    };
  }, []);

  // Live Cloud Firestore subscription (strictly gated on authReady + signed-in uid + memberId)
  const cloudUid = cloudUser?.uid || '';
  useEffect(() => {
    if (!cloudAuthReady || !cloudUid || !memberId) return;

    const unsubscribe = subscribeMemberCloudAFitData({
      ownerUid: cloudUid,
      memberId,
      onConnection: conn => setCloudConnection(conn),
      onRecords: recs => setCloudRecords(recs),
      onSyncLogs: logs => setCloudSyncLogs(logs),
      onError: err => {
        setFeedback({
          type: 'warning',
          message: `Cloud Sync permission or connection notice: ${err.message.slice(0, 180)}`
        });
      }
    });

    return unsubscribe;
  }, [cloudAuthReady, cloudUid, memberId]);

  // Check native platform runtime availability once on mount
  useEffect(() => {
    let active = true;
    Promise.all([
      defaultAFitSyncManager.checkPlatformAvailability('ios_healthkit'),
      defaultAFitSyncManager.checkPlatformAvailability('android_health_connect')
    ]).then(([iosAvail, androidAvail]) => {
      if (!active) return;
      setAvailability({
        ios_healthkit: iosAvail,
        android_health_connect: androidAvail,
        file_export: { available: true, runtime: 'web' }
      });
    });
    return () => {
      active = false;
    };
  }, []);

  const connection = cloudConnection || localConnection;
  const records = mergeRecords(cloudRecords, localRecords);
  const syncLogs = mergeLogs(cloudSyncLogs, localSyncLogs);

  const signInCloud = useCallback(async () => {
    setIsCloudAuthLoading(true);
    setFeedback(null);
    try {
      const user = await signInWithGoogleForCloudSync();
      setFeedback({
        type: 'success',
        message: `Cloud Sync connected as ${user.email}. AFit readings synced from your phone health hub or report uploads will now stream live to your Wellness_OS web portal.`
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? `Google Cloud Sign-In could not complete: ${err.message}`
            : 'Google Cloud Sign-In failed.'
      });
    } finally {
      setIsCloudAuthLoading(false);
    }
  }, []);

  const signOutCloud = useCallback(async () => {
    setIsCloudAuthLoading(true);
    try {
      await signOutCloudSync();
      setFeedback({
        type: 'info',
        message: 'Signed out of Cloud Sync. Local Wellness_OS data remains intact.'
      });
    } finally {
      setIsCloudAuthLoading(false);
    }
  }, []);

  const connect = useCallback(
    async (
      platform: AFitPlatform,
      requestedMetrics: AFitMetricKey[] = DEFAULT_REQUESTED_METRICS,
      opts?: {
        autoSyncOnOpen?: boolean;
        backgroundSyncEnabled?: boolean;
        sharedHouseholdMode?: boolean;
      }
    ) => {
      if (!identity) return;
      setIsSyncing(true);
      setFeedback(null);
      try {
        const res = await defaultAFitSyncManager.connect(identity, platform, requestedMetrics, opts);
        reloadFromStore();

        if (cloudUser?.uid) {
          await upsertCloudConnection(res.connection);
        }

        setFeedback({
          type: res.connection.status === 'permission_revoked' ? 'warning' : 'info',
          message:
            res.platformNote ||
            `Connected AFit via ${
              platform === 'ios_healthkit'
                ? 'Apple HealthKit (iPhone)'
                : platform === 'android_health_connect'
                ? 'Android Health Connect'
                : 'AFit Report / Health Export Upload'
            }${cloudUser?.uid ? ' and saved to Cloud Firestore.' : '.'}`
        });
      } catch (err) {
        setFeedback({
          type: 'error',
          message: err instanceof Error ? err.message : 'Unable to connect AFit.'
        });
      } finally {
        setIsSyncing(false);
      }
    },
    [identity, reloadFromStore, cloudUser?.uid]
  );

  const synchronizeNow = useCallback(
    async (
      trigger: 'manual' | 'automatic' | 'background' | 'initial_historical' = 'manual',
      lookbackDays?: number
    ) => {
      if (!identity) return;
      setIsSyncing(true);
      if (trigger === 'manual' || trigger === 'initial_historical') {
        setFeedback(null);
      }
      try {
        const res = await defaultAFitSyncManager.synchronize(identity, trigger, lookbackDays);
        reloadFromStore();

        if (cloudUser?.uid) {
          const cloudConnId = await upsertCloudConnection(res.connection);
          await saveCloudRecords([...res.newlyConfirmed, ...res.newlyPendingReview]);
          await appendCloudSyncLog(res.log, cloudConnId);
        }

        if (res.newlyConfirmed.length > 0 && onRecordConfirmed) {
          onRecordConfirmed(res.newlyConfirmed[0]);
        }

        if (res.log.status === 'failed' || res.log.status === 'permission_revoked') {
          setFeedback({
            type: res.log.status === 'permission_revoked' ? 'warning' : 'error',
            message: res.platformNotice || res.log.errorMessage || 'Synchronization did not complete.'
          });
        } else {
          const summary = `Synced ${res.log.recordsImported} confirmed reading(s), ${res.log.recordsPendingReview} awaiting ownership confirmation, ${res.log.duplicatesSkipped} duplicate(s) skipped.`;
          setFeedback({
            type: res.log.recordsPendingReview > 0 ? 'warning' : 'success',
            message: res.platformNotice ? `${summary} ${res.platformNotice}` : summary
          });
        }
      } catch (err) {
        setFeedback({
          type: 'error',
          message: err instanceof Error ? err.message : 'Synchronization failed.'
        });
      } finally {
        setIsSyncing(false);
      }
    },
    [identity, onRecordConfirmed, reloadFromStore, cloudUser?.uid]
  );

  // Automatic sync on app open / foreground resume when connected to native HealthKit / Health Connect
  useEffect(() => {
    if (!AFIT_INTEGRATION_ENABLED || !identity || !connection) return;
    if (connection.status !== 'connected' || !connection.autoSyncOnOpen) return;
    if (connection.platform === 'file_export') return;

    const platformAvail = availability[connection.platform];
    if (!platformAvail?.available) return;

    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        synchronizeNow('automatic');
      }
    };

    document.addEventListener('visibilitychange', handleResume);
    return () => {
      document.removeEventListener('visibilitychange', handleResume);
    };
  }, [identity, connection, availability, synchronizeNow]);

  const importExportFile = useCallback(
    async (file: File) => {
      if (!identity) return;
      setIsSyncing(true);
      setFeedback(null);
      try {
        const text = await file.text();
        const res = defaultAFitSyncManager.importHealthExportFile(identity, file.name, text);
        reloadFromStore();

        if (cloudUser?.uid) {
          const cloudConnId = await upsertCloudConnection(res.connection);
          await saveCloudRecords([...res.newlyConfirmed, ...res.newlyPendingReview]);
          await appendCloudSyncLog(res.log, cloudConnId);
        }

        if (res.newlyConfirmed.length > 0 && onRecordConfirmed) {
          onRecordConfirmed(res.newlyConfirmed[0]);
        }

        const msg = `Imported ${res.log.recordsImported} confirmed reading(s)${
          res.log.recordsPendingReview > 0
            ? `, ${res.log.recordsPendingReview} pending household ownership confirmation`
            : ''
        }${res.log.duplicatesSkipped > 0 ? `, ${res.log.duplicatesSkipped} duplicate(s) skipped` : ''}${
          cloudUser?.uid ? ' (synced to Cloud Firestore).' : '.'
        }`;

        setFeedback({
          type: res.log.recordsPendingReview > 0 ? 'warning' : 'success',
          message: res.platformNotice ? `${msg} ${res.platformNotice}` : msg
        });
      } catch (err) {
        setFeedback({
          type: 'error',
          message: err instanceof Error ? err.message : 'Unable to parse uploaded health export file.'
        });
      } finally {
        setIsSyncing(false);
      }
    },
    [identity, onRecordConfirmed, reloadFromStore, cloudUser?.uid]
  );

  const updatePreferences = useCallback(
    async (
      updates: Partial<{
        requestedMetrics: AFitMetricKey[];
        grantedMetrics: AFitMetricKey[];
        autoSyncOnOpen: boolean;
        backgroundSyncEnabled: boolean;
        sharedHouseholdMode: boolean;
        androidCompatibilityStatus: AndroidCompatibilityStatus;
      }>
    ) => {
      if (!memberId) return;
      const updated = defaultAFitSyncManager.updatePreferences(memberId, updates);
      reloadFromStore();
      if (cloudUser?.uid && updated) {
        try {
          await updateCloudConnectionPreferences(updated);
        } catch (err) {
          setFeedback({
            type: 'warning',
            message:
              err instanceof Error ? err.message : 'Could not mirror preference update to Cloud DB.'
          });
        }
      }
    },
    [memberId, reloadFromStore, cloudUser?.uid]
  );

  const refreshPermissions = useCallback(async () => {
    if (!identity) return;
    setIsSyncing(true);
    try {
      const res = await defaultAFitSyncManager.refreshPermissions(identity);
      reloadFromStore();
      if (cloudUser?.uid && res.connection) {
        await updateCloudConnectionPreferences(res.connection);
      }
      if (res.platformNote) {
        setFeedback({ type: 'info', message: res.platformNote });
      }
    } finally {
      setIsSyncing(false);
    }
  }, [identity, reloadFromStore, cloudUser?.uid]);

  const confirmPendingRecord = useCallback(
    async (recordId: string) => {
      if (!identity) return;
      const nowIso = new Date().toISOString();
      const confirmed = defaultAFitSyncManager.confirmPendingRecord(recordId, identity.userId);
      reloadFromStore();

      if (cloudUser?.uid) {
        try {
          await updateCloudRecordOwnership(recordId, 'confirmed', identity.userId, nowIso);
        } catch (err) {
          console.warn('[AFitCloud] Ownership confirm update notice:', err);
        }
      }

      const target = confirmed || records.find(r => r.id === recordId);
      if (target && onRecordConfirmed) {
        onRecordConfirmed({ ...target, ownershipStatus: 'confirmed' });
      }
      setFeedback({
        type: 'success',
        message: 'Reading confirmed and saved to your personal Wellness_OS health record.'
      });
    },
    [identity, onRecordConfirmed, reloadFromStore, cloudUser?.uid, records]
  );

  const rejectPendingRecord = useCallback(
    async (recordId: string) => {
      defaultAFitSyncManager.rejectPendingRecord(recordId);
      reloadFromStore();
      if (cloudUser?.uid) {
        try {
          await updateCloudRecordOwnership(recordId, 'rejected');
        } catch (err) {
          console.warn('[AFitCloud] Ownership reject update notice:', err);
        }
      }
      setFeedback({
        type: 'info',
        message: 'Ambiguous reading dismissed and excluded from your personal health record.'
      });
    },
    [reloadFromStore, cloudUser?.uid]
  );

  const disconnect = useCallback(
    async (keepConfirmedRecords = true) => {
      if (!memberId) return;
      const disconnected = defaultAFitSyncManager.disconnect(memberId, keepConfirmedRecords);
      reloadFromStore();
      if (cloudUser?.uid && disconnected) {
        try {
          await upsertCloudConnection(disconnected);
        } catch (err) {
          console.warn('[AFitCloud] Cloud disconnect update notice:', err);
        }
      }
      setFeedback({
        type: 'info',
        message: keepConfirmedRecords
          ? 'AFit disconnected. Previously confirmed body composition records remain preserved.'
          : 'AFit disconnected and local AFit sync cache cleared.'
      });
    },
    [memberId, reloadFromStore, cloudUser?.uid]
  );

  const confirmedRecords = records.filter(r => r.ownershipStatus === 'confirmed');
  const pendingReviewRecords = records.filter(r => r.ownershipStatus === 'pending_review');

  return {
    enabled: AFIT_INTEGRATION_ENABLED,
    connection,
    confirmedRecords,
    pendingReviewRecords,
    syncLogs,
    availability,
    isSyncing,
    feedback,
    clearFeedback: () => setFeedback(null),
    // Cloud DB state & controls
    cloudAuthReady,
    cloudUser,
    cloudOnline,
    cloudProjectInfo: CLOUD_PROJECT_INFO,
    isCloudAuthLoading,
    signInCloud,
    signOutCloud,
    // Actions
    connect,
    synchronizeNow,
    importExportFile,
    updatePreferences,
    refreshPermissions,
    confirmPendingRecord,
    rejectPendingRecord,
    disconnect
  };
}
