export type AFitPlatform =
  | 'ios_healthkit'
  | 'android_health_connect'
  | 'file_export';

export type AFitMetricKey =
  | 'weightKg'
  | 'bmi'
  | 'bodyFatPct'
  | 'fatMassKg'
  | 'leanBodyMassKg'
  | 'muscleMassKg'
  | 'skeletalMuscleMassKg'
  | 'skeletalMusclePct'
  | 'bodyWaterPct'
  | 'bodyWaterKg'
  | 'boneMassKg'
  | 'visceralFatLevel'
  | 'basalMetabolicRateKcal';

export type MetricAvailabilityReason =
  | 'synced'
  | 'not_supported_by_os'
  | 'not_exported_by_afit'
  | 'permission_denied'
  | 'no_records_in_range'
  | 'android_unverified';

export type SyncTriggerMode =
  | 'initial_historical'
  | 'automatic'
  | 'background'
  | 'manual'
  | 'file_import';

export type MeasurementMethod = 'BIA Estimate' | 'Scale Weight Only' | 'Unknown';

export type OwnershipStatus = 'confirmed' | 'pending_review' | 'rejected';

export type AndroidCompatibilityStatus =
  | 'unverified'
  | 'verified_supported'
  | 'verified_partial'
  | 'incompatible';

export interface MetricSupportStatus {
  metric: AFitMetricKey;
  status: MetricAvailabilityReason;
  platformTypeName?: string;
  note?: string;
}

export interface AFitDeviceConnection {
  id: string;
  userId: string;
  memberId: string;
  memberNumber: string;
  platform: AFitPlatform;
  status: 'disconnected' | 'connected' | 'permission_revoked' | 'error';
  requestedMetrics: AFitMetricKey[];
  grantedMetrics: AFitMetricKey[];
  deniedMetrics: AFitMetricKey[];
  autoSyncOnOpen: boolean;
  backgroundSyncEnabled: boolean;
  sharedHouseholdMode: boolean;
  androidCompatibilityStatus: AndroidCompatibilityStatus;
  connectedAt?: string;
  disconnectedAt?: string;
  lastSyncAt?: string;
  lastSyncCursor?: string;
  lastSyncStatus?: 'success' | 'partial' | 'failed' | 'permission_revoked';
  lastSyncTrigger?: SyncTriggerMode;
  lastErrorCode?: string;
  lastErrorMessage?: string;
  updatedAt: string;
}

export interface AFitBodyCompositionRecord {
  id: string;
  userId: string;
  memberId: string;
  memberNumber: string;

  // Provenance & Deduplication
  sourcePlatform: AFitPlatform;
  sourceAppName: string;
  sourceAppIdentifier?: string;
  sourceDeviceModel?: string;
  sourceProfileLabel?: string; // Name/profile column from shared-scale export if present
  measurementMethod: MeasurementMethod;
  externalRecordIds: Partial<Record<AFitMetricKey, string>>;
  dedupKey: string;

  // Ownership / Shared Family Scale Confirmation
  ownershipStatus: OwnershipStatus;
  ambiguityReason?: string;
  confirmedByUserId?: string;
  confirmedAt?: string;

  // Canonical Timestamps
  measuredAt: string; // Original measurement ISO-8601 UTC timestamp
  measuredTimezoneOffset?: string;
  importedAt: string; // Sync ingestion ISO-8601 UTC timestamp
  syncLogId: string;

  // Canonical Normalized Metrics (ONLY populated when truly returned by source)
  weightKg?: number;
  bmi?: number;
  bodyFatPct?: number; // Always 0–100
  fatMassKg?: number;
  leanBodyMassKg?: number;
  muscleMassKg?: number;
  skeletalMuscleMassKg?: number;
  skeletalMusclePct?: number; // 0–100
  bodyWaterPct?: number; // 0–100
  bodyWaterKg?: number;
  boneMassKg?: number;
  visceralFatLevel?: number;
  basalMetabolicRateKcal?: number;
  additionalMetrics?: Record<string, { value: number; unit: string; originalType: string }>;

  // Transparency & Unit Audit
  availableMetrics: AFitMetricKey[];
  unavailableMetrics: MetricSupportStatus[];
  rawUnitAudit: Partial<Record<AFitMetricKey, string>>;
}

export interface AFitSyncLogEntry {
  id: string;
  connectionId: string;
  userId: string;
  memberId: string;
  memberNumber: string;
  platform: AFitPlatform;
  syncType: SyncTriggerMode;
  windowStart: string;
  windowEnd: string;
  startedAt: string;
  completedAt: string;
  status: 'success' | 'partial' | 'failed' | 'permission_revoked';
  recordsFetched: number;
  recordsImported: number;
  recordsPendingReview: number;
  duplicatesSkipped: number;
  invalidSamplesSkipped: number;
  metricsSynced: AFitMetricKey[];
  unavailableMetrics: MetricSupportStatus[];
  retryCount: number;
  errorCode?: string;
  errorMessage?: string;
  notes?: string;
}

export interface AFitRawSample {
  metric: AFitMetricKey;
  value: number;
  unit: string;
  measuredAt: string; // ISO-8601
  measuredTimezoneOffset?: string;
  externalId?: string;
  sourceAppName?: string;
  sourceAppIdentifier?: string;
  sourceDeviceModel?: string;
  sourceProfileLabel?: string;
  originalType?: string;
}

export interface AFitAdapterAvailability {
  available: boolean;
  runtime: 'capacitor_ios' | 'capacitor_android' | 'web';
  reason?: string;
  requiresManualVerification?: boolean;
}

export interface AFitPermissionResult {
  granted: AFitMetricKey[];
  denied: AFitMetricKey[];
  unsupported: MetricSupportStatus[];
  platformNote?: string;
}

export interface AFitAdapterFetchResult {
  samples: AFitRawSample[];
  unavailableMetrics: MetricSupportStatus[];
  permissionRevoked?: boolean;
  platformNotice?: string;
}

export interface AFitHealthAdapter {
  platform: AFitPlatform;
  checkAvailability(): Promise<AFitAdapterAvailability>;
  requestPermissions(metrics: AFitMetricKey[]): Promise<AFitPermissionResult>;
  checkGrantedPermissions(metrics: AFitMetricKey[]): Promise<AFitPermissionResult>;
  fetchBodyComposition(params: {
    metrics: AFitMetricKey[];
    windowStart: string;
    windowEnd: string;
  }): Promise<AFitAdapterFetchResult>;
}
