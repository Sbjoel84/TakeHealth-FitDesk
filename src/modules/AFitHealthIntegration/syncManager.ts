import {
  AFIT_ANDROID_DEFAULT_LOOKBACK_DAYS,
  AFIT_DEFAULT_INITIAL_LOOKBACK_DAYS,
  AFIT_MAX_SYNC_RETRIES,
  AFIT_SYNC_OVERLAP_MINUTES,
  DEFAULT_REQUESTED_METRICS,
  getPlatformCapabilityBaseline
} from './config';
import { androidHealthConnectAdapter } from './adapters/androidHealthConnectAdapter';
import { iosHealthKitAdapter } from './adapters/iosHealthKitAdapter';
import { parseHealthExportFile } from './adapters/fileExportParser';
import { coalesceAndNormalizeSamples, isDuplicateRecord } from './normalizer';
import { AFitStorageRepository, defaultAFitRepository } from './repository';
import {
  AFitAdapterAvailability,
  AFitBodyCompositionRecord,
  AFitDeviceConnection,
  AFitHealthAdapter,
  AFitMetricKey,
  AFitPlatform,
  AFitSyncLogEntry,
  AndroidCompatibilityStatus,
  SyncTriggerMode
} from './types';

export interface MemberIdentityContext {
  userId: string;
  memberId: string;
  memberNumber: string;
  fullName: string;
  currentWeightKg?: number;
  afitProfileId?: string;
}

export interface SyncExecutionResult {
  log: AFitSyncLogEntry;
  connection: AFitDeviceConnection;
  newlyConfirmed: AFitBodyCompositionRecord[];
  newlyPendingReview: AFitBodyCompositionRecord[];
  platformNotice?: string;
}

function getAdapter(platform: AFitPlatform): AFitHealthAdapter | null {
  if (platform === 'ios_healthkit') return iosHealthKitAdapter;
  if (platform === 'android_health_connect') return androidHealthConnectAdapter;
  return null;
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function isNonRetryableError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes('unavailable') ||
    lower.includes('native ios') ||
    lower.includes('native android') ||
    lower.includes('not installed') ||
    lower.includes('not registered') ||
    lower.includes('permission') ||
    lower.includes('revoked')
  );
}

export class AFitSyncManager {
  constructor(private readonly repo: AFitStorageRepository = defaultAFitRepository) {}

  async checkPlatformAvailability(platform: AFitPlatform): Promise<AFitAdapterAvailability> {
    if (platform === 'file_export') {
      return {
        available: true,
        runtime: 'web'
      };
    }
    const adapter = getAdapter(platform);
    if (!adapter) {
      return { available: false, runtime: 'web', reason: 'Unknown platform' };
    }
    return adapter.checkAvailability();
  }

  getConnection(memberId: string): AFitDeviceConnection | null {
    return this.repo.getConnection(memberId);
  }

  getRecords(memberId: string): AFitBodyCompositionRecord[] {
    return this.repo.getRecordsForMember(memberId);
  }

  getSyncLogs(memberId: string): AFitSyncLogEntry[] {
    return this.repo.getSyncLogsForMember(memberId);
  }

  async connect(
    identity: MemberIdentityContext,
    platform: AFitPlatform,
    requestedMetrics: AFitMetricKey[] = DEFAULT_REQUESTED_METRICS,
    options?: {
      autoSyncOnOpen?: boolean;
      backgroundSyncEnabled?: boolean;
      sharedHouseholdMode?: boolean;
    }
  ): Promise<{ connection: AFitDeviceConnection; platformNote?: string }> {
    const nowIso = new Date().toISOString();
    const existing = this.repo.getConnection(identity.memberId);

    let grantedMetrics: AFitMetricKey[] = [...requestedMetrics];
    let deniedMetrics: AFitMetricKey[] = [];
    let status: AFitDeviceConnection['status'] = 'connected';
    let platformNote: string | undefined;

    const adapter = getAdapter(platform);
    if (adapter) {
      const avail = await adapter.checkAvailability();
      if (avail.available) {
        const perm = await adapter.requestPermissions(requestedMetrics);
        grantedMetrics = perm.granted;
        deniedMetrics = perm.denied;
        platformNote = perm.platformNote;
        if (grantedMetrics.length === 0 && deniedMetrics.length > 0) {
          status = 'permission_revoked';
        }
      } else {
        // Still allow saving the connection configuration cleanly while disclosing native requirement
        const baseline = getPlatformCapabilityBaseline(platform);
        grantedMetrics = requestedMetrics.filter(m =>
          baseline.some(b => b.metric === m && b.status !== 'not_supported_by_os')
        );
        deniedMetrics = [];
        platformNote = avail.reason;
      }
    }

    const connection: AFitDeviceConnection = {
      id: existing?.id || `afit-conn-${Date.now()}`,
      userId: identity.userId,
      memberId: identity.memberId,
      memberNumber: identity.memberNumber,
      platform,
      status,
      requestedMetrics,
      grantedMetrics,
      deniedMetrics,
      autoSyncOnOpen: options?.autoSyncOnOpen ?? existing?.autoSyncOnOpen ?? true,
      backgroundSyncEnabled: options?.backgroundSyncEnabled ?? existing?.backgroundSyncEnabled ?? false,
      sharedHouseholdMode: options?.sharedHouseholdMode ?? existing?.sharedHouseholdMode ?? false,
      androidCompatibilityStatus: existing?.androidCompatibilityStatus ?? 'unverified',
      connectedAt: nowIso,
      disconnectedAt: undefined,
      lastSyncAt: existing?.platform === platform ? existing.lastSyncAt : undefined,
      lastSyncCursor: existing?.platform === platform ? existing.lastSyncCursor : undefined,
      lastSyncStatus: existing?.platform === platform ? existing.lastSyncStatus : undefined,
      lastErrorCode: undefined,
      lastErrorMessage: undefined,
      updatedAt: nowIso
    };

    this.repo.saveConnection(connection);
    return { connection, platformNote };
  }

  updatePreferences(
    memberId: string,
    updates: Partial<
      Pick<
        AFitDeviceConnection,
        | 'requestedMetrics'
        | 'grantedMetrics'
        | 'autoSyncOnOpen'
        | 'backgroundSyncEnabled'
        | 'sharedHouseholdMode'
        | 'androidCompatibilityStatus'
      >
    >
  ): AFitDeviceConnection | null {
    const existing = this.repo.getConnection(memberId);
    if (!existing) return null;
    const updated: AFitDeviceConnection = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString()
    };
    this.repo.saveConnection(updated);
    return updated;
  }

  async refreshPermissions(identity: MemberIdentityContext): Promise<{
    connection: AFitDeviceConnection | null;
    platformNote?: string;
  }> {
    const existing = this.repo.getConnection(identity.memberId);
    if (!existing) return { connection: null };

    const adapter = getAdapter(existing.platform);
    if (!adapter) {
      return {
        connection: existing,
        platformNote: 'File export upload mode reads only files you explicitly choose.'
      };
    }

    const perm = await adapter.requestPermissions(existing.requestedMetrics);
    const updated: AFitDeviceConnection = {
      ...existing,
      grantedMetrics: perm.granted.length > 0 ? perm.granted : existing.grantedMetrics,
      deniedMetrics: perm.denied,
      status: perm.granted.length === 0 && perm.denied.length > 0 ? 'permission_revoked' : 'connected',
      lastErrorCode: undefined,
      lastErrorMessage: undefined,
      updatedAt: new Date().toISOString()
    };
    this.repo.saveConnection(updated);
    return { connection: updated, platformNote: perm.platformNote };
  }

  disconnect(memberId: string, keepConfirmedRecords = true): AFitDeviceConnection | null {
    const existing = this.repo.getConnection(memberId);
    if (!existing) return null;

    const nowIso = new Date().toISOString();
    const disconnected: AFitDeviceConnection = {
      ...existing,
      status: 'disconnected',
      disconnectedAt: nowIso,
      lastSyncCursor: undefined,
      updatedAt: nowIso
    };

    if (!keepConfirmedRecords) {
      this.repo.clearMemberSyncData(memberId, false);
    }
    this.repo.saveConnection(disconnected);
    return disconnected;
  }

  /**
   * Executes Initial Historical, Automatic (on app open/resume), Background, or Manual sync
   * against Apple HealthKit or Android Health Connect with incremental cursor + 5-min overlap,
   * exponential backoff retries, duplicate prevention, and audit logging.
   */
  async synchronize(
    identity: MemberIdentityContext,
    trigger: Exclude<SyncTriggerMode, 'file_import'> = 'manual',
    lookbackDaysOverride?: number
  ): Promise<SyncExecutionResult> {
    const connection = this.repo.getConnection(identity.memberId);
    if (!connection || connection.status === 'disconnected') {
      throw new Error('AFit is not connected. Connect AFit before synchronizing.');
    }

    if (connection.platform === 'file_export') {
      throw new Error(
        'You are connected in Report Upload mode. Select an exported AFit CSV, Apple Health XML, or Health Connect JSON file to import measurements.'
      );
    }

    const adapter = getAdapter(connection.platform);
    if (!adapter) {
      throw new Error('No adapter available for selected platform.');
    }

    const startedAt = new Date().toISOString();
    const windowEnd = startedAt;
    const isInitial = !connection.lastSyncCursor || trigger === 'initial_historical';
    const defaultLookback =
      connection.platform === 'android_health_connect'
        ? AFIT_ANDROID_DEFAULT_LOOKBACK_DAYS
        : AFIT_DEFAULT_INITIAL_LOOKBACK_DAYS;
    const lookbackDays = lookbackDaysOverride ?? defaultLookback;

    const windowStart = isInitial
      ? new Date(Date.now() - lookbackDays * 86_400_000).toISOString()
      : new Date(
          new Date(connection.lastSyncCursor as string).getTime() -
            AFIT_SYNC_OVERLAP_MINUTES * 60_000
        ).toISOString();

    const syncLogId = `afit-sync-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    let retryCount = 0;
    let lastError: Error | null = null;
    let fetchResult = null;

    while (retryCount <= AFIT_MAX_SYNC_RETRIES) {
      try {
        fetchResult = await adapter.fetchBodyComposition({
          metrics: connection.grantedMetrics.length > 0 ? connection.grantedMetrics : connection.requestedMetrics,
          windowStart,
          windowEnd
        });
        lastError = null;
        break;
      } catch (err) {
        lastError = err instanceof Error ? err : new Error('Unknown health platform sync error');
        if (isNonRetryableError(lastError.message) || retryCount === AFIT_MAX_SYNC_RETRIES) {
          break;
        }
        retryCount++;
        await sleep(500 * Math.pow(2, retryCount - 1));
      }
    }

    const completedAt = new Date().toISOString();

    // Handle error outcome (cursor is NOT advanced)
    if (lastError || !fetchResult) {
      const errorMessage = lastError?.message || 'Synchronization failed.';
      const log: AFitSyncLogEntry = {
        id: syncLogId,
        connectionId: connection.id,
        userId: identity.userId,
        memberId: identity.memberId,
        memberNumber: identity.memberNumber,
        platform: connection.platform,
        syncType: isInitial ? 'initial_historical' : trigger,
        windowStart,
        windowEnd,
        startedAt,
        completedAt,
        status: 'failed',
        recordsFetched: 0,
        recordsImported: 0,
        recordsPendingReview: 0,
        duplicatesSkipped: 0,
        invalidSamplesSkipped: 0,
        metricsSynced: [],
        unavailableMetrics: getPlatformCapabilityBaseline(connection.platform),
        retryCount,
        errorCode: 'PLATFORM_UNAVAILABLE',
        errorMessage
      };

      const updatedConn: AFitDeviceConnection = {
        ...connection,
        status: errorMessage.toLowerCase().includes('revoked') ? 'permission_revoked' : 'error',
        lastSyncAt: completedAt,
        lastSyncStatus: 'failed',
        lastSyncTrigger: log.syncType,
        lastErrorCode: log.errorCode,
        lastErrorMessage: errorMessage,
        updatedAt: completedAt
      };

      this.repo.appendSyncLog(log);
      this.repo.saveConnection(updatedConn);
      return {
        log,
        connection: updatedConn,
        newlyConfirmed: [],
        newlyPendingReview: [],
        platformNotice: errorMessage
      };
    }

    // Handle explicit permission revocation
    if (fetchResult.permissionRevoked) {
      const log: AFitSyncLogEntry = {
        id: syncLogId,
        connectionId: connection.id,
        userId: identity.userId,
        memberId: identity.memberId,
        memberNumber: identity.memberNumber,
        platform: connection.platform,
        syncType: isInitial ? 'initial_historical' : trigger,
        windowStart,
        windowEnd,
        startedAt,
        completedAt,
        status: 'permission_revoked',
        recordsFetched: 0,
        recordsImported: 0,
        recordsPendingReview: 0,
        duplicatesSkipped: 0,
        invalidSamplesSkipped: 0,
        metricsSynced: [],
        unavailableMetrics: fetchResult.unavailableMetrics,
        retryCount,
        errorCode: 'PERMISSION_REVOKED',
        errorMessage: fetchResult.platformNotice || 'Health platform read permissions were revoked.'
      };

      const updatedConn: AFitDeviceConnection = {
        ...connection,
        status: 'permission_revoked',
        lastSyncAt: completedAt,
        lastSyncStatus: 'permission_revoked',
        lastSyncTrigger: log.syncType,
        lastErrorCode: 'PERMISSION_REVOKED',
        lastErrorMessage: log.errorMessage,
        updatedAt: completedAt
      };

      this.repo.appendSyncLog(log);
      this.repo.saveConnection(updatedConn);
      return {
        log,
        connection: updatedConn,
        newlyConfirmed: [],
        newlyPendingReview: [],
        platformNotice: fetchResult.platformNotice
      };
    }

    // Coalesce, normalize, deduplicate, and check household ambiguity
    const existingRecords = this.repo.getRecordsForMember(identity.memberId);
    const { records: normalized, invalidSamplesSkipped } = coalesceAndNormalizeSamples({
      samples: fetchResult.samples,
      userId: identity.userId,
      memberId: identity.memberId,
      memberNumber: identity.memberNumber,
      memberFullName: identity.fullName,
      memberBaselineWeightKg: identity.currentWeightKg,
      sourcePlatform: connection.platform,
      syncLogId,
      sharedHouseholdMode: connection.sharedHouseholdMode,
      platformUnavailableMetrics: fetchResult.unavailableMetrics
    });

    const uniqueNew: AFitBodyCompositionRecord[] = [];
    let duplicatesSkipped = 0;

    for (const candidate of normalized) {
      if (isDuplicateRecord(candidate, [...existingRecords, ...uniqueNew])) {
        duplicatesSkipped++;
      } else {
        uniqueNew.push(candidate);
      }
    }

    this.repo.saveRecords(uniqueNew);

    const newlyConfirmed = uniqueNew.filter(r => r.ownershipStatus === 'confirmed');
    const newlyPendingReview = uniqueNew.filter(r => r.ownershipStatus === 'pending_review');
    const metricsSynced = Array.from(
      new Set(uniqueNew.flatMap(r => r.availableMetrics))
    );

    const latestMeasuredAt =
      uniqueNew.length > 0
        ? uniqueNew[0].measuredAt
        : connection.lastSyncCursor || completedAt;

    const status: AFitSyncLogEntry['status'] =
      fetchResult.unavailableMetrics.length > 0 && uniqueNew.length > 0 ? 'partial' : 'success';

    const log: AFitSyncLogEntry = {
      id: syncLogId,
      connectionId: connection.id,
      userId: identity.userId,
      memberId: identity.memberId,
      memberNumber: identity.memberNumber,
      platform: connection.platform,
      syncType: isInitial ? 'initial_historical' : trigger,
      windowStart,
      windowEnd,
      startedAt,
      completedAt,
      status,
      recordsFetched: normalized.length,
      recordsImported: newlyConfirmed.length,
      recordsPendingReview: newlyPendingReview.length,
      duplicatesSkipped,
      invalidSamplesSkipped,
      metricsSynced,
      unavailableMetrics: fetchResult.unavailableMetrics,
      retryCount,
      notes: fetchResult.platformNotice
    };

    const updatedConn: AFitDeviceConnection = {
      ...connection,
      status: 'connected',
      lastSyncAt: completedAt,
      lastSyncCursor: latestMeasuredAt,
      lastSyncStatus: status,
      lastSyncTrigger: log.syncType,
      lastErrorCode: undefined,
      lastErrorMessage: undefined,
      updatedAt: completedAt
    };

    this.repo.appendSyncLog(log);
    this.repo.saveConnection(updatedConn);

    return {
      log,
      connection: updatedConn,
      newlyConfirmed,
      newlyPendingReview,
      platformNotice: fetchResult.platformNotice
    };
  }

  /**
   * Imports a real AFit CSV, Apple Health export.xml, or Health Connect JSON file.
   * Validates every measurement, preserves original timestamps & units, prevents duplicates,
   * and flags shared-household / mismatched-profile rows for explicit user confirmation.
   */
  importHealthExportFile(
    identity: MemberIdentityContext,
    fileName: string,
    fileContent: string
  ): SyncExecutionResult {
    const startedAt = new Date().toISOString();
    let connection = this.repo.getConnection(identity.memberId);

    if (!connection) {
      connection = {
        id: `afit-conn-${Date.now()}`,
        userId: identity.userId,
        memberId: identity.memberId,
        memberNumber: identity.memberNumber,
        platform: 'file_export',
        status: 'connected',
        requestedMetrics: DEFAULT_REQUESTED_METRICS,
        grantedMetrics: DEFAULT_REQUESTED_METRICS,
        deniedMetrics: [],
        autoSyncOnOpen: false,
        backgroundSyncEnabled: false,
        sharedHouseholdMode: false,
        androidCompatibilityStatus: 'unverified',
        connectedAt: startedAt,
        updatedAt: startedAt
      };
      this.repo.saveConnection(connection);
    }

    const syncLogId = `afit-import-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const parsed = parseHealthExportFile(fileName, fileContent);
    const existingRecords = this.repo.getRecordsForMember(identity.memberId);

    const { records: normalized, invalidSamplesSkipped } = coalesceAndNormalizeSamples({
      samples: parsed.samples,
      userId: identity.userId,
      memberId: identity.memberId,
      memberNumber: identity.memberNumber,
      memberFullName: identity.fullName,
      memberBaselineWeightKg: identity.currentWeightKg,
      sourcePlatform: 'file_export',
      syncLogId,
      sharedHouseholdMode: connection.sharedHouseholdMode || parsed.detectedProfiles.length > 1,
      platformUnavailableMetrics: parsed.unavailableMetrics
    });

    const uniqueNew: AFitBodyCompositionRecord[] = [];
    let duplicatesSkipped = 0;

    for (const candidate of normalized) {
      if (
        identity.afitProfileId &&
        candidate.sourceProfileLabel &&
        candidate.sourceProfileLabel.trim().toLowerCase() ===
          identity.afitProfileId.trim().toLowerCase()
      ) {
        candidate.ownershipStatus = 'confirmed';
        candidate.ambiguityReason = undefined;
        candidate.confirmedByUserId = identity.userId;
        candidate.confirmedAt = new Date().toISOString();
      }
      if (isDuplicateRecord(candidate, [...existingRecords, ...uniqueNew])) {
        duplicatesSkipped++;
      } else {
        uniqueNew.push(candidate);
      }
    }

    this.repo.saveRecords(uniqueNew);

    const newlyConfirmed = uniqueNew.filter(r => r.ownershipStatus === 'confirmed');
    const newlyPendingReview = uniqueNew.filter(r => r.ownershipStatus === 'pending_review');
    const metricsSynced = Array.from(new Set(uniqueNew.flatMap(r => r.availableMetrics)));
    const completedAt = new Date().toISOString();

    const timestamps = normalized.map(r => r.measuredAt).sort();
    const windowStart = timestamps[0] || startedAt;
    const windowEnd = timestamps[timestamps.length - 1] || completedAt;

    const notesParts: string[] = [`Imported from ${fileName} (${parsed.format}).`];
    if (parsed.detectedProfiles.length > 1) {
      notesParts.push(
        `Multiple household profiles detected (${parsed.detectedProfiles.join(', ')}) — readings placed in Pending Ownership Review.`
      );
    }
    if (parsed.warnings.length > 0) {
      notesParts.push(parsed.warnings[0]);
    }

    const log: AFitSyncLogEntry = {
      id: syncLogId,
      connectionId: connection.id,
      userId: identity.userId,
      memberId: identity.memberId,
      memberNumber: identity.memberNumber,
      platform: 'file_export',
      syncType: 'file_import',
      windowStart,
      windowEnd,
      startedAt,
      completedAt,
      status: uniqueNew.length === 0 && duplicatesSkipped === 0 ? 'partial' : 'success',
      recordsFetched: normalized.length,
      recordsImported: newlyConfirmed.length,
      recordsPendingReview: newlyPendingReview.length,
      duplicatesSkipped,
      invalidSamplesSkipped,
      metricsSynced,
      unavailableMetrics: parsed.unavailableMetrics,
      retryCount: 0,
      notes: notesParts.join(' ')
    };

    const updatedConn: AFitDeviceConnection = {
      ...connection,
      status: 'connected',
      lastSyncAt: completedAt,
      lastSyncCursor: windowEnd,
      lastSyncStatus: log.status,
      lastSyncTrigger: 'file_import',
      lastErrorCode: undefined,
      lastErrorMessage: undefined,
      updatedAt: completedAt
    };

    this.repo.appendSyncLog(log);
    this.repo.saveConnection(updatedConn);

    return {
      log,
      connection: updatedConn,
      newlyConfirmed,
      newlyPendingReview,
      platformNotice: notesParts.join(' ')
    };
  }

  /**
   * User explicitly confirms an ambiguous / shared-household reading belongs to their profile.
   */
  confirmPendingRecord(
    recordId: string,
    confirmingUserId: string
  ): AFitBodyCompositionRecord | null {
    return this.repo.updateRecord(recordId, rec => ({
      ...rec,
      ownershipStatus: 'confirmed',
      confirmedByUserId: confirmingUserId,
      confirmedAt: new Date().toISOString()
    }));
  }

  /**
   * User rejects a reading belonging to another household member so it never enters their record.
   */
  rejectPendingRecord(recordId: string): AFitBodyCompositionRecord | null {
    return this.repo.updateRecord(recordId, rec => ({
      ...rec,
      ownershipStatus: 'rejected'
    }));
  }
}

export const defaultAFitSyncManager = new AFitSyncManager();
