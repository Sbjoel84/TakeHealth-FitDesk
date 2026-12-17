import { AFitMetricKey, AFitPlatform, MetricSupportStatus } from './types';

export const AFIT_INTEGRATION_ENABLED = true;
export const AFIT_STORAGE_KEY = 'takehealth_afit_integration_v1';
export const AFIT_SYNC_OVERLAP_MINUTES = 5;
export const AFIT_DEFAULT_INITIAL_LOOKBACK_DAYS = 90;
export const AFIT_ANDROID_DEFAULT_LOOKBACK_DAYS = 30;
export const AFIT_COALESCE_WINDOW_MS = 15_000; // 15 seconds bucket per weigh-in
export const AFIT_MAX_SYNC_RETRIES = 3;

export const AFIT_BIA_DISCLAIMER =
  'AFit Smart Scale body composition measurements are estimates derived from Bioelectrical Impedance Analysis (BIA) and your profile details. They are not equivalent to hospital-grade DEXA scans or clinical assessments, and readings may vary with hydration, recent meals, exercise, and measurement conditions.';

export const AFIT_VENDOR_SDK_NOTE =
  'Direct scale SDK/API inquiries may be directed to Shenzhen Elink Things (app@elinkthings.com). Wellness_OS does not reverse-engineer private Bluetooth protocols or rely on undocumented APIs.';

export interface MetricDefinition {
  key: AFitMetricKey;
  label: string;
  shortLabel: string;
  canonicalUnit: string;
  minBound: number;
  maxBound: number;
  decimals: number;
  healthKitIdentifier?: string;
  healthConnectRecord?: string;
}

export const AFIT_METRIC_CATALOG: MetricDefinition[] = [
  {
    key: 'weightKg',
    label: 'Body Weight',
    shortLabel: 'Weight',
    canonicalUnit: 'kg',
    minBound: 15,
    maxBound: 400,
    decimals: 1,
    healthKitIdentifier: 'HKQuantityTypeIdentifierBodyMass',
    healthConnectRecord: 'WeightRecord'
  },
  {
    key: 'bmi',
    label: 'Body Mass Index (BMI)',
    shortLabel: 'BMI',
    canonicalUnit: 'kg/m²',
    minBound: 8,
    maxBound: 90,
    decimals: 1,
    healthKitIdentifier: 'HKQuantityTypeIdentifierBodyMassIndex',
    healthConnectRecord: undefined
  },
  {
    key: 'bodyFatPct',
    label: 'Body Fat Percentage',
    shortLabel: 'Body Fat',
    canonicalUnit: '%',
    minBound: 2,
    maxBound: 80,
    decimals: 1,
    healthKitIdentifier: 'HKQuantityTypeIdentifierBodyFatPercentage',
    healthConnectRecord: 'BodyFatRecord'
  },
  {
    key: 'fatMassKg',
    label: 'Fat Mass',
    shortLabel: 'Fat Mass',
    canonicalUnit: 'kg',
    minBound: 0.5,
    maxBound: 250,
    decimals: 1,
    healthKitIdentifier: undefined,
    healthConnectRecord: undefined
  },
  {
    key: 'leanBodyMassKg',
    label: 'Lean Body Mass',
    shortLabel: 'Lean Mass',
    canonicalUnit: 'kg',
    minBound: 10,
    maxBound: 200,
    decimals: 1,
    healthKitIdentifier: 'HKQuantityTypeIdentifierLeanBodyMass',
    healthConnectRecord: 'LeanBodyMassRecord'
  },
  {
    key: 'muscleMassKg',
    label: 'Muscle Mass',
    shortLabel: 'Muscle Mass',
    canonicalUnit: 'kg',
    minBound: 8,
    maxBound: 180,
    decimals: 1,
    healthKitIdentifier: undefined,
    healthConnectRecord: undefined
  },
  {
    key: 'skeletalMuscleMassKg',
    label: 'Skeletal Muscle Mass',
    shortLabel: 'Skeletal Muscle',
    canonicalUnit: 'kg',
    minBound: 5,
    maxBound: 150,
    decimals: 1,
    healthKitIdentifier: undefined,
    healthConnectRecord: undefined
  },
  {
    key: 'skeletalMusclePct',
    label: 'Skeletal Muscle %',
    shortLabel: 'Skeletal Muscle %',
    canonicalUnit: '%',
    minBound: 10,
    maxBound: 75,
    decimals: 1,
    healthKitIdentifier: undefined,
    healthConnectRecord: undefined
  },
  {
    key: 'bodyWaterPct',
    label: 'Body Water %',
    shortLabel: 'Body Water %',
    canonicalUnit: '%',
    minBound: 25,
    maxBound: 85,
    decimals: 1,
    healthKitIdentifier: undefined,
    healthConnectRecord: undefined
  },
  {
    key: 'bodyWaterKg',
    label: 'Body Water Mass',
    shortLabel: 'Body Water',
    canonicalUnit: 'kg',
    minBound: 8,
    maxBound: 150,
    decimals: 1,
    healthKitIdentifier: undefined,
    healthConnectRecord: 'BodyWaterMassRecord'
  },
  {
    key: 'boneMassKg',
    label: 'Bone Mass',
    shortLabel: 'Bone Mass',
    canonicalUnit: 'kg',
    minBound: 0.5,
    maxBound: 15,
    decimals: 2,
    healthKitIdentifier: undefined,
    healthConnectRecord: 'BoneMassRecord'
  },
  {
    key: 'visceralFatLevel',
    label: 'Visceral Fat Index',
    shortLabel: 'Visceral Fat',
    canonicalUnit: 'index',
    minBound: 1,
    maxBound: 60,
    decimals: 1,
    healthKitIdentifier: undefined,
    healthConnectRecord: undefined
  },
  {
    key: 'basalMetabolicRateKcal',
    label: 'Basal Metabolic Rate (BMR)',
    shortLabel: 'BMR',
    canonicalUnit: 'kcal/day',
    minBound: 500,
    maxBound: 6000,
    decimals: 0,
    healthKitIdentifier: 'HKQuantityTypeIdentifierBasalEnergyBurned',
    healthConnectRecord: 'BasalMetabolicRateRecord'
  }
];

export const AFIT_METRIC_MAP: Record<AFitMetricKey, MetricDefinition> =
  AFIT_METRIC_CATALOG.reduce((acc, item) => {
    acc[item.key] = item;
    return acc;
  }, {} as Record<AFitMetricKey, MetricDefinition>);

export const DEFAULT_REQUESTED_METRICS: AFitMetricKey[] = AFIT_METRIC_CATALOG.map(m => m.key);

/**
 * Honest platform capability disclosure per OS.
 * Never claims AFit exports a metric that the OS or app does not expose.
 */
export function getPlatformCapabilityBaseline(platform: AFitPlatform): MetricSupportStatus[] {
  if (platform === 'ios_healthkit') {
    return AFIT_METRIC_CATALOG.map(m => {
      if (m.key === 'weightKg' || m.key === 'bmi' || m.key === 'bodyFatPct') {
        return {
          metric: m.key,
          status: 'synced',
          platformTypeName: m.healthKitIdentifier,
          note: 'Documented AFit iPhone route: AFit Health → Me → Sync health report → Apple Health.'
        };
      }
      if (m.key === 'leanBodyMassKg' || m.key === 'basalMetabolicRateKcal') {
        return {
          metric: m.key,
          status: 'not_exported_by_afit',
          platformTypeName: m.healthKitIdentifier,
          note: 'Supported by Apple HealthKit; imported only if your AFit Health version writes this type.'
        };
      }
      return {
        metric: m.key,
        status: 'not_supported_by_os',
        note: 'Apple HealthKit does not provide a standard quantity type for this BIA metric. Use AFit Export Upload if your scale exports it.'
      };
    });
  }

  if (platform === 'android_health_connect') {
    return AFIT_METRIC_CATALOG.map(m => {
      if (m.healthConnectRecord) {
        return {
          metric: m.key,
          status: 'android_unverified',
          platformTypeName: m.healthConnectRecord,
          note: 'Supported by Android Health Connect, but requires verifying on your Android device whether your AFit Health build exports this record.'
        };
      }
      return {
        metric: m.key,
        status: 'not_supported_by_os',
        note: 'Android Health Connect does not define a standard record type for this metric. Use AFit Export Upload if your scale exports it.'
      };
    });
  }

  // file_export
  return AFIT_METRIC_CATALOG.map(m => ({
    metric: m.key,
    status: 'synced',
    note: 'Imported directly when present as a column/record in your uploaded AFit CSV, Apple Health XML, or Health Connect JSON file.'
  }));
}

export const PLATFORM_SETUP_GUIDES: Record<
  AFitPlatform,
  { title: string; badge: string; steps: string[]; limitationNote: string }
> = {
  ios_healthkit: {
    title: 'iPhone · Apple Health (HealthKit)',
    badge: 'Documented AFit Route',
    steps: [
      'Open AFit Health on your iPhone and pair your AFit Smart Scale via Bluetooth.',
      'In AFit Health, go to Me → Sync health report and enable Apple Health.',
      'Confirm write permissions under iPhone Settings → Health → Data Access & Devices → AFit Health.',
      'Grant Wellness_OS read-only Apple Health access and step onto your scale.'
    ],
    limitationNote:
      'Apple HealthKit natively supports Weight, BMI, Body Fat %, Lean Body Mass, and Basal Energy. Metrics such as Visceral Fat, Bone Mass, and Body Water are not standard HealthKit types and will not be fabricated.'
  },
  android_health_connect: {
    title: 'Android · Health Connect',
    badge: 'Compatibility Check Required',
    steps: [
      'Ensure Health Connect is enabled on your Android phone (built into Android 14+, or Play Store app on Android 9–13).',
      'Open AFit Health → Settings and verify whether your AFit app build supports writing to Health Connect.',
      'Check Android Settings → Health Connect → App permissions → AFit Health to confirm which body composition records AFit writes.',
      'If your Android AFit build does not reliably export to Health Connect, use the AFit Export Upload fallback.'
    ],
    limitationNote:
      'Android AFit Health Connect export varies by app version and device. Wellness_OS never assumes unsupported metrics synced and defaults initial Android history lookback to 30 days per Health Connect rules.'
  },
  file_export: {
    title: 'AFit Report / Health Export Upload',
    badge: 'Works on Desktop & Mobile Web',
    steps: [
      'Export your historical body composition records from AFit Health (CSV/Excel saved as CSV), Apple Health (export.xml), or a Health Connect export (JSON/CSV).',
      'Upload the file below — Wellness_OS validates units, prevents duplicates, and preserves exact original measurement dates.',
      'Review and confirm your readings (especially on shared household scales) before committing them to your personal health record.'
    ],
    limitationNote:
      'Only columns and measurements present in your uploaded file are imported. Missing metrics remain blank and are never invented.'
  }
};
