import { AFIT_METRIC_MAP } from '../config';
import {
  AFitAdapterAvailability,
  AFitAdapterFetchResult,
  AFitHealthAdapter,
  AFitMetricKey,
  AFitPermissionResult,
  AFitRawSample,
  MetricSupportStatus
} from '../types';

interface CapacitorHealthConnectBridge {
  isAvailable?: () => Promise<{ available: boolean; reason?: string }>;
  checkPermissions?: (opts: { read: string[] }) => Promise<{ granted?: string[]; denied?: string[] }>;
  requestAuthorization?: (opts: { read: string[]; write?: string[] }) => Promise<{
    granted?: string[];
    denied?: string[];
  }>;
  queryRecords?: (opts: {
    dataType: string;
    startDate: string;
    endDate: string;
    limit?: number;
  }) => Promise<{
    records?: Array<{
      id?: string;
      clientRecordId?: string;
      value: number;
      unit?: string;
      time?: string;
      startDate?: string;
      dataOrigin?: string;
      sourceName?: string;
      deviceModel?: string;
    }>;
  }>;
}

const HEALTH_CONNECT_TYPE_MAP: Partial<Record<AFitMetricKey, string>> = {
  weightKg: 'weight',
  bodyFatPct: 'bodyFat',
  leanBodyMassKg: 'leanBodyMass',
  bodyWaterKg: 'bodyWaterMass',
  boneMassKg: 'boneMass',
  basalMetabolicRateKcal: 'basalMetabolicRate'
};

function getAndroidCapacitorRuntime(): {
  isNativeAndroid: boolean;
  plugin: CapacitorHealthConnectBridge | null;
} {
  if (typeof window === 'undefined') {
    return { isNativeAndroid: false, plugin: null };
  }
  const cap = (window as unknown as {
    Capacitor?: {
      isNativePlatform?: () => boolean;
      getPlatform?: () => string;
      Plugins?: Record<string, CapacitorHealthConnectBridge>;
    };
  }).Capacitor;

  const isNativeAndroid = Boolean(
    cap?.isNativePlatform?.() && cap?.getPlatform?.() === 'android'
  );
  const plugin =
    cap?.Plugins?.Health ||
    cap?.Plugins?.CapacitorHealth ||
    cap?.Plugins?.HealthConnect ||
    null;

  return { isNativeAndroid, plugin };
}

export class AndroidHealthConnectAdapter implements AFitHealthAdapter {
  public readonly platform = 'android_health_connect' as const;

  async checkAvailability(): Promise<AFitAdapterAvailability> {
    const { isNativeAndroid, plugin } = getAndroidCapacitorRuntime();
    if (!isNativeAndroid) {
      return {
        available: false,
        runtime: 'web',
        requiresManualVerification: true,
        reason:
          'Android Health Connect requires the native Android Wellness_OS app (Capacitor Android build). Additionally, AFit Android Health Connect export varies by app version and must be verified on your Android device — use the AFit Export Upload fallback if unavailable.'
      };
    }

    if (!plugin) {
      return {
        available: false,
        runtime: 'capacitor_android',
        requiresManualVerification: true,
        reason:
          'Capacitor Android runtime detected, but the Health Connect plugin is not registered yet. Follow NATIVE_SETUP_GUIDE.md to add Health Connect permissions and intent filters.'
      };
    }

    if (plugin.isAvailable) {
      try {
        const res = await plugin.isAvailable();
        return {
          available: Boolean(res?.available),
          runtime: 'capacitor_android',
          requiresManualVerification: true,
          reason: res?.available
            ? undefined
            : res?.reason ||
              'Health Connect is not installed or unavailable on this Android device (install Health Connect from Google Play on Android 9–13, or enable it in Settings on Android 14+).'
        };
      } catch (err) {
        return {
          available: false,
          runtime: 'capacitor_android',
          requiresManualVerification: true,
          reason:
            err instanceof Error ? err.message : 'Unable to check Android Health Connect availability.'
        };
      }
    }

    return {
      available: true,
      runtime: 'capacitor_android',
      requiresManualVerification: true
    };
  }

  private partitionSupportedMetrics(metrics: AFitMetricKey[]): {
    supported: AFitMetricKey[];
    unsupported: MetricSupportStatus[];
  } {
    const supported: AFitMetricKey[] = [];
    const unsupported: MetricSupportStatus[] = [];

    for (const metric of metrics) {
      const def = AFIT_METRIC_MAP[metric];
      if (HEALTH_CONNECT_TYPE_MAP[metric] && def?.healthConnectRecord) {
        supported.push(metric);
      } else {
        unsupported.push({
          metric,
          status: 'not_supported_by_os',
          note: 'Android Health Connect does not define a standard record class for this metric.'
        });
      }
    }
    return { supported, unsupported };
  }

  async requestPermissions(metrics: AFitMetricKey[]): Promise<AFitPermissionResult> {
    const { supported, unsupported } = this.partitionSupportedMetrics(metrics);
    const availability = await this.checkAvailability();

    if (!availability.available) {
      return {
        granted: [],
        denied: supported,
        unsupported,
        platformNote: availability.reason
      };
    }

    const { plugin } = getAndroidCapacitorRuntime();
    const readTypes = supported
      .map(m => HEALTH_CONNECT_TYPE_MAP[m])
      .filter((t): t is string => Boolean(t));

    if (plugin?.requestAuthorization) {
      const res = await plugin.requestAuthorization({ read: readTypes, write: [] });
      const grantedSet = new Set(res?.granted || readTypes);
      const granted = supported.filter(m => grantedSet.has(HEALTH_CONNECT_TYPE_MAP[m] || ''));
      const denied = supported.filter(m => !grantedSet.has(HEALTH_CONNECT_TYPE_MAP[m] || ''));
      return {
        granted,
        denied,
        unsupported,
        platformNote:
          'Health Connect read permissions updated. Verify in Android Settings → Health Connect → App permissions → AFit Health that AFit is actively writing records on your device.'
      };
    }

    return {
      granted: supported,
      denied: [],
      unsupported
    };
  }

  async checkGrantedPermissions(metrics: AFitMetricKey[]): Promise<AFitPermissionResult> {
    const { supported, unsupported } = this.partitionSupportedMetrics(metrics);
    const availability = await this.checkAvailability();
    if (!availability.available) {
      return {
        granted: [],
        denied: supported,
        unsupported,
        platformNote: availability.reason
      };
    }

    const { plugin } = getAndroidCapacitorRuntime();
    if (plugin?.checkPermissions) {
      const readTypes = supported
        .map(m => HEALTH_CONNECT_TYPE_MAP[m])
        .filter((t): t is string => Boolean(t));
      const res = await plugin.checkPermissions({ read: readTypes });
      const grantedSet = new Set(res?.granted || []);
      const granted = supported.filter(m => grantedSet.has(HEALTH_CONNECT_TYPE_MAP[m] || ''));
      const denied = supported.filter(m => !grantedSet.has(HEALTH_CONNECT_TYPE_MAP[m] || ''));
      return { granted, denied, unsupported };
    }

    return { granted: supported, denied: [], unsupported };
  }

  async fetchBodyComposition(params: {
    metrics: AFitMetricKey[];
    windowStart: string;
    windowEnd: string;
  }): Promise<AFitAdapterFetchResult> {
    const { supported, unsupported } = this.partitionSupportedMetrics(params.metrics);
    const availability = await this.checkAvailability();

    if (!availability.available) {
      throw new Error(
        availability.reason || 'Android Health Connect is unavailable in this runtime environment.'
      );
    }

    const { plugin } = getAndroidCapacitorRuntime();
    if (!plugin) {
      throw new Error('Native Android Health Connect plugin is not installed.');
    }

    // Detect permission revocation before querying
    const permCheck = await this.checkGrantedPermissions(supported);
    if (permCheck.granted.length === 0 && supported.length > 0) {
      return {
        samples: [],
        permissionRevoked: true,
        unavailableMetrics: [
          ...unsupported,
          ...supported.map(m => ({
            metric: m,
            status: 'permission_denied' as const,
            platformTypeName: AFIT_METRIC_MAP[m].healthConnectRecord,
            note: 'Health Connect read permission was revoked or not granted.'
          }))
        ],
        platformNotice:
          'Android Health Connect read permissions are currently revoked. Re-authorize permissions to resume synchronization.'
      };
    }

    const samples: AFitRawSample[] = [];
    const unavailableMetrics: MetricSupportStatus[] = [
      ...unsupported,
      ...permCheck.denied.map(m => ({
        metric: m,
        status: 'permission_denied' as const,
        platformTypeName: AFIT_METRIC_MAP[m].healthConnectRecord,
        note: 'Read permission denied in Health Connect.'
      }))
    ];

    for (const metric of permCheck.granted) {
      const dataType = HEALTH_CONNECT_TYPE_MAP[metric];
      const def = AFIT_METRIC_MAP[metric];
      if (!dataType || !plugin.queryRecords) continue;

      const res = await plugin.queryRecords({
        dataType,
        startDate: params.windowStart,
        endDate: params.windowEnd,
        limit: 500
      });
      const records = res?.records || [];

      if (records.length === 0) {
        unavailableMetrics.push({
          metric,
          status: 'not_exported_by_afit',
          platformTypeName: def.healthConnectRecord,
          note: 'No Health Connect records found in this window. Confirm whether your AFit Health Android build writes this record type.'
        });
        continue;
      }

      for (const r of records) {
        const ts = r.time || r.startDate;
        if (!ts || typeof r.value !== 'number') continue;
        samples.push({
          metric,
          value: r.value,
          unit: r.unit || def.canonicalUnit,
          measuredAt: ts,
          externalId: r.id || r.clientRecordId,
          sourceAppName: r.sourceName || 'AFit Health (Health Connect)',
          sourceAppIdentifier: r.dataOrigin,
          sourceDeviceModel: r.deviceModel,
          originalType: def.healthConnectRecord
        });
      }
    }

    const platformNotice =
      samples.length === 0
        ? 'No Health Connect body composition records found. On Android, AFit Health Connect export compatibility depends on your app build — if AFit does not appear in Health Connect, use the AFit Export Upload fallback.'
        : undefined;

    return {
      samples,
      unavailableMetrics,
      platformNotice
    };
  }
}

export const androidHealthConnectAdapter = new AndroidHealthConnectAdapter();
