import {
  AFIT_COALESCE_WINDOW_MS,
  AFIT_METRIC_MAP
} from './config';
import {
  AFitBodyCompositionRecord,
  AFitMetricKey,
  AFitPlatform,
  AFitRawSample,
  MeasurementMethod,
  MetricSupportStatus
} from './types';

const LB_TO_KG = 0.45359237;
const KJ_TO_KCAL = 1 / 4.184;

export interface NormalizationResult {
  records: AFitBodyCompositionRecord[];
  invalidSamplesSkipped: number;
}

/**
 * Normalizes a single raw sample value into its canonical Wellness_OS unit.
 * Returns null if the sample is NaN or outside safe physiological sanity bounds.
 */
export function normalizeSampleValue(
  metric: AFitMetricKey,
  rawValue: number,
  rawUnit: string
): { value: number; originalUnit: string } | null {
  if (typeof rawValue !== 'number' || !Number.isFinite(rawValue)) return null;

  const def = AFIT_METRIC_MAP[metric];
  if (!def) return null;

  const u = (rawUnit || def.canonicalUnit).trim().toLowerCase();
  let normalized = rawValue;

  // Mass conversions -> kg
  if (
    metric === 'weightKg' ||
    metric === 'fatMassKg' ||
    metric === 'leanBodyMassKg' ||
    metric === 'muscleMassKg' ||
    metric === 'skeletalMuscleMassKg' ||
    metric === 'bodyWaterKg' ||
    metric === 'boneMassKg'
  ) {
    if (u === 'lb' || u === 'lbs' || u === 'pound' || u === 'pounds') {
      normalized = rawValue * LB_TO_KG;
    } else if (u === 'g' || u === 'gram' || u === 'grams') {
      normalized = rawValue / 1000;
    }
  }

  // Percentage conversions -> 0-100 scale (HealthKit stores bodyFatPercentage as 0.0-1.0 fraction)
  if (
    metric === 'bodyFatPct' ||
    metric === 'skeletalMusclePct' ||
    metric === 'bodyWaterPct'
  ) {
    if (u === 'fraction' || u === 'ratio' || (rawValue > 0 && rawValue <= 1.0)) {
      normalized = rawValue * 100;
    }
  }

  // Energy conversions -> kcal/day
  if (metric === 'basalMetabolicRateKcal') {
    if (u === 'kj' || u === 'kj/day' || u === 'kilojoule') {
      normalized = rawValue * KJ_TO_KCAL;
    }
  }

  // Sanity bounds check
  if (normalized < def.minBound || normalized > def.maxBound) {
    return null;
  }

  const factor = Math.pow(10, def.decimals);
  return {
    value: Math.round(normalized * factor) / factor,
    originalUnit: rawUnit || def.canonicalUnit
  };
}

/**
 * Deterministic deduplication fingerprint for a weigh-in bucket.
 * Stable across repeated syncs and overlapping time windows.
 */
export function buildDedupKey(params: {
  memberId: string;
  sourcePlatform: AFitPlatform;
  measuredAtIso: string;
  weightKg?: number;
  bodyFatPct?: number;
  sourceProfileLabel?: string;
}): string {
  const ts = new Date(params.measuredAtIso).getTime();
  // Round to nearest minute so minor timestamp jitter across syncs still deduplicates cleanly
  const minuteBucket = Number.isFinite(ts)
    ? Math.floor(ts / 60_000)
    : params.measuredAtIso.slice(0, 16);
  const w = params.weightKg !== undefined ? params.weightKg.toFixed(2) : 'na';
  const bf = params.bodyFatPct !== undefined ? params.bodyFatPct.toFixed(2) : 'na';
  const prof = (params.sourceProfileLabel || '').trim().toLowerCase();
  return `${params.memberId}|${params.sourcePlatform}|${minuteBucket}|${w}|${bf}|${prof}`;
}

/**
 * Evaluates whether a coalesced record should pause in pending_review for explicit user confirmation.
 * Protects shared household / family scales from silently assigning another person's reading.
 */
export function evaluateOwnershipAmbiguity(params: {
  sharedHouseholdMode: boolean;
  memberFullName: string;
  memberBaselineWeightKg?: number;
  recordWeightKg?: number;
  sourceProfileLabel?: string;
}): { ambiguous: boolean; reason?: string } {
  const {
    sharedHouseholdMode,
    memberFullName,
    memberBaselineWeightKg,
    recordWeightKg,
    sourceProfileLabel
  } = params;

  // 1. Explicit profile label mismatch (e.g., family CSV row labeled "Mary" when logged in as "John")
  if (sourceProfileLabel && sourceProfileLabel.trim().length > 0) {
    const labelNorm = sourceProfileLabel.trim().toLowerCase();
    const memberNorm = memberFullName.trim().toLowerCase();
    const firstName = memberNorm.split(/\s+/)[0];
    if (labelNorm !== memberNorm && !labelNorm.includes(firstName) && !memberNorm.includes(labelNorm)) {
      return {
        ambiguous: true,
        reason: `Export profile "${sourceProfileLabel}" does not match ${memberFullName}. Confirm or assign to the right family member.`
      };
    }
  }

  // 2. Shared household scale mode enabled -> always require explicit confirmation
  if (sharedHouseholdMode) {
    return {
      ambiguous: true,
      reason: 'Shared Household Scale Mode is active. Please confirm this reading belongs to your profile before saving.'
    };
  }

  // 3. Large sudden weight deviation (> 12% AND > 10 kg from member baseline) -> possible family member weigh-in
  if (
    memberBaselineWeightKg &&
    memberBaselineWeightKg >= 20 &&
    recordWeightKg !== undefined
  ) {
    const diffKg = Math.abs(recordWeightKg - memberBaselineWeightKg);
    const diffPct = diffKg / memberBaselineWeightKg;
    if (diffKg >= 10 && diffPct >= 0.12) {
      return {
        ambiguous: true,
        reason: `Weight (${recordWeightKg} kg) differs by ${diffKg.toFixed(1)} kg from your current profile (${memberBaselineWeightKg} kg). Confirm this is your measurement and not another household member.`
      };
    }
  }

  return { ambiguous: false };
}

/**
 * Coalesces raw per-metric OS samples into unified AFitBodyCompositionRecord objects,
 * validates bounds, normalizes units, preserves original timestamps & units, and flags ambiguities.
 */
export function coalesceAndNormalizeSamples(params: {
  samples: AFitRawSample[];
  userId: string;
  memberId: string;
  memberNumber: string;
  memberFullName: string;
  memberBaselineWeightKg?: number;
  sourcePlatform: AFitPlatform;
  syncLogId: string;
  sharedHouseholdMode: boolean;
  platformUnavailableMetrics: MetricSupportStatus[];
}): NormalizationResult {
  let invalidSamplesSkipped = 0;

  // Filter valid ISO timestamps & sort chronologically
  const validEntries: {
    sample: AFitRawSample;
    ms: number;
    normValue: number;
    originalUnit: string;
  }[] = [];

  for (const sample of params.samples) {
    const ms = new Date(sample.measuredAt).getTime();
    if (!Number.isFinite(ms)) {
      invalidSamplesSkipped++;
      continue;
    }
    const norm = normalizeSampleValue(sample.metric, sample.value, sample.unit);
    if (!norm) {
      invalidSamplesSkipped++;
      continue;
    }
    validEntries.push({
      sample,
      ms,
      normValue: norm.value,
      originalUnit: norm.originalUnit
    });
  }

  validEntries.sort((a, b) => a.ms - b.ms);

  // Group into weigh-in buckets (±15s per sourceApp + sourceProfileLabel)
  interface Bucket {
    anchorMs: number;
    measuredAt: string;
    measuredTimezoneOffset?: string;
    sourceAppName: string;
    sourceAppIdentifier?: string;
    sourceDeviceModel?: string;
    sourceProfileLabel?: string;
    entries: typeof validEntries;
  }

  const buckets: Bucket[] = [];
  for (const entry of validEntries) {
    const appKey = (entry.sample.sourceAppIdentifier || entry.sample.sourceAppName || 'AFit Health').toLowerCase();
    const profKey = (entry.sample.sourceProfileLabel || '').toLowerCase();

    const matching = buckets.find(
      b =>
        Math.abs(b.anchorMs - entry.ms) <= AFIT_COALESCE_WINDOW_MS &&
        (b.sourceAppIdentifier || b.sourceAppName).toLowerCase() === appKey &&
        (b.sourceProfileLabel || '').toLowerCase() === profKey
    );

    if (matching) {
      matching.entries.push(entry);
    } else {
      buckets.push({
        anchorMs: entry.ms,
        measuredAt: new Date(entry.ms).toISOString(),
        measuredTimezoneOffset: entry.sample.measuredTimezoneOffset,
        sourceAppName: entry.sample.sourceAppName || 'AFit Health',
        sourceAppIdentifier: entry.sample.sourceAppIdentifier,
        sourceDeviceModel: entry.sample.sourceDeviceModel,
        sourceProfileLabel: entry.sample.sourceProfileLabel,
        entries: [entry]
      });
    }
  }

  const nowIso = new Date().toISOString();
  const records: AFitBodyCompositionRecord[] = [];

  for (let i = 0; i < buckets.length; i++) {
    const b = buckets[i];
    const externalRecordIds: Partial<Record<AFitMetricKey, string>> = {};
    const rawUnitAudit: Partial<Record<AFitMetricKey, string>> = {};
    const metricValues: Partial<Record<AFitMetricKey, number>> = {};
    const availableSet = new Set<AFitMetricKey>();

    for (const item of b.entries) {
      const m = item.sample.metric;
      metricValues[m] = item.normValue;
      rawUnitAudit[m] = item.originalUnit;
      availableSet.add(m);
      if (item.sample.externalId) {
        externalRecordIds[m] = item.sample.externalId;
      }
    }

    // Cross-field physiological check: sub-masses cannot exceed total weight if weight is present
    if (metricValues.weightKg !== undefined) {
      const subMassKeys: AFitMetricKey[] = [
        'fatMassKg',
        'leanBodyMassKg',
        'muscleMassKg',
        'skeletalMuscleMassKg',
        'bodyWaterKg',
        'boneMassKg'
      ];
      for (const smk of subMassKeys) {
        if (metricValues[smk] !== undefined && (metricValues[smk] as number) > metricValues.weightKg) {
          delete metricValues[smk];
          availableSet.delete(smk);
          invalidSamplesSkipped++;
        }
      }
    }

    const availableMetrics = Array.from(availableSet);
    if (availableMetrics.length === 0) continue;

    // Determine measurement method truthfully
    const hasBiaMetric = availableMetrics.some(
      m => m !== 'weightKg' && m !== 'bmi'
    );
    const measurementMethod: MeasurementMethod = hasBiaMetric
      ? 'BIA Estimate'
      : metricValues.weightKg !== undefined
      ? 'Scale Weight Only'
      : 'Unknown';

    const dedupKey = buildDedupKey({
      memberId: params.memberId,
      sourcePlatform: params.sourcePlatform,
      measuredAtIso: b.measuredAt,
      weightKg: metricValues.weightKg,
      bodyFatPct: metricValues.bodyFatPct,
      sourceProfileLabel: b.sourceProfileLabel
    });

    const ambiguity = evaluateOwnershipAmbiguity({
      sharedHouseholdMode: params.sharedHouseholdMode,
      memberFullName: params.memberFullName,
      memberBaselineWeightKg: params.memberBaselineWeightKg,
      recordWeightKg: metricValues.weightKg,
      sourceProfileLabel: b.sourceProfileLabel
    });

    // Only keep unavailable entries for metrics NOT present in this record
    const unavailableMetrics = params.platformUnavailableMetrics.filter(
      u => !availableSet.has(u.metric)
    );

    records.push({
      id: `afit-rec-${b.anchorMs}-${i}-${Math.random().toString(36).slice(2, 7)}`,
      userId: params.userId,
      memberId: params.memberId,
      memberNumber: params.memberNumber,
      sourcePlatform: params.sourcePlatform,
      sourceAppName: b.sourceAppName,
      sourceAppIdentifier: b.sourceAppIdentifier,
      sourceDeviceModel: b.sourceDeviceModel,
      sourceProfileLabel: b.sourceProfileLabel,
      measurementMethod,
      externalRecordIds,
      dedupKey,
      ownershipStatus: ambiguity.ambiguous ? 'pending_review' : 'confirmed',
      ambiguityReason: ambiguity.reason,
      confirmedByUserId: ambiguity.ambiguous ? undefined : params.userId,
      confirmedAt: ambiguity.ambiguous ? undefined : nowIso,
      measuredAt: b.measuredAt,
      measuredTimezoneOffset: b.measuredTimezoneOffset,
      importedAt: nowIso,
      syncLogId: params.syncLogId,
      ...metricValues,
      availableMetrics,
      unavailableMetrics,
      rawUnitAudit
    });
  }

  // Sort newest first
  records.sort((a, b) => b.measuredAt.localeCompare(a.measuredAt));

  return { records, invalidSamplesSkipped };
}

/**
 * Checks whether an incoming record is a duplicate of any existing record
 * by either OS external sample IDs or deterministic dedupKey.
 */
export function isDuplicateRecord(
  incoming: AFitBodyCompositionRecord,
  existingRecords: AFitBodyCompositionRecord[]
): boolean {
  const incomingExternalIds = Object.values(incoming.externalRecordIds).filter(Boolean);

  for (const existing of existingRecords) {
    if (existing.memberId !== incoming.memberId) continue;
    if (existing.dedupKey === incoming.dedupKey) return true;

    if (incomingExternalIds.length > 0) {
      const existingIds = new Set(Object.values(existing.externalRecordIds).filter(Boolean));
      if (incomingExternalIds.some(id => id && existingIds.has(id))) {
        return true;
      }
    }
  }
  return false;
}
