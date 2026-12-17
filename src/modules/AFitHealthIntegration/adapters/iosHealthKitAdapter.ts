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

/**
 * Runtime-safe bridge interface for Capacitor iOS HealthKit plugins
 * (compatible with @capgo/capacitor-health or @capacitor/health-fitness).
 */
interface CapacitorHealthPluginBridge {
  isAvailable?: () => Promise<{ available: boolean; reason?: string }>;
  requestAuthorization?: (opts: { read: string[]; write?: string[] }) => Promise<unknown>;
  queryRecords?: (opts: {
    dataType: string;
    startDate: string;
    endDate: string;
    limit?: number;
  }) => Promise<{
    records?: Array<{
      id?: string;
      uuid?: string;
      value: number;
      unit?: string;
      startDate?: string;
      endDate?: string;
      sourceName?: string;
      sourceBundleId?: string;
      deviceModel?: string;
    }>;
  }>;
  readSamples?: (opts: {
    dataType: string;
    startDate: string;
    endDate: string;
  }) => Promise<{
    samples?: Array<{
      id?: string;
      uuid?: string;
      value: number;
      unit?: string;
      startDate?: string;
      sourceName?: string;
      sourceId?: string;
    }>;
  }>;
}

const HEALTHKIT_PLUGIN_TYPE_MAP: Partial<Record<AFitMetricKey, string>> = {
  weightKg: 'weight',
  bmi: 'bodyMassIndex',
  bodyFatPct: 'bodyFat',
  leanBodyMassKg: 'leanBodyMass',
  basalMetabolicRateKcal: 'basalEnergyBurned'
};

function getCapacitorRuntime(): {
  isNativeIos: boolean;
  plugin: CapacitorHealthPluginBridge | null;
} {
  if (typeof window === 'undefined') {
    return { isNativeIos: false, plugin: null };
  }
  const cap = (window as unknown as {
    Capacitor?: {
      isNativePlatform?: () => boolean;
      getPlatform?: () => string;
      Plugins?: Record<string, CapacitorHealthPluginBridge>;
    };
  }).Capacitor;

  const isNativeIos = Boolean(cap?.isNativePlatform?.() && cap?.getPlatform?.() === 'ios');
  const plugin =
    cap?.Plugins?.Health ||
    cap?.Plugins?.CapacitorHealth ||
    cap?.Plugins?.HealthKit ||
    null;

  return { isNativeIos, plugin };
}

export class IOSHealthKitAdapter implements AFitHealthAdapter {
  public readonly platform = 'ios_healthkit' as const;

  async checkAvailability(): Promise<AFitAdapterAvailability> {
    const { isNativeIos, plugin } = getCapacitorRuntime();
    if (!isNativeIos) {
      return {
        available: false,
        runtime: 'web',
        reason:
          'Apple HealthKit can only be read inside the native iOS Wellness_OS app (Capacitor iOS build). On desktop or mobile web browsers, use the AFit Report / Apple Health Export Upload fallback.'
      };
    }

    if (!plugin) {
      return {
        available: false,
        runtime: 'capacitor_ios',
        reason:
          'Capacitor iOS runtime detected, but the native HealthKit bridge plugin is not registered yet. Follow NATIVE_SETUP_GUIDE.md to enable the HealthKit capability and plugin.'
      };
    }

    if (plugin.isAvailable) {
      try {
        const res = await plugin.isAvailable();
        return {
          available: Boolean(res?.available),
          runtime: 'capacitor_ios',
          reason: res?.available
            ? undefined
            : res?.reason || 'Apple Health is not available on this iOS device (e.g., older iPad).'
        };
      } catch (err) {
        return {
          available: false,
          runtime: 'capacitor_ios',
          reason: err instanceof Error ? err.message : 'Unable to query Apple Health availability.'
        };
      }
    }

    return { available: true, runtime: 'capacitor_ios' };
  }

  private partitionSupportedMetrics(metrics: AFitMetricKey[]): {
    supported: AFitMetricKey[];
    unsupported: MetricSupportStatus[];
  } {
    const supported: AFitMetricKey[] = [];
    const unsupported: MetricSupportStatus[] = [];

    for (const metric of metrics) {
      const def = AFIT_METRIC_MAP[metric];
      if (HEALTHKIT_PLUGIN_TYPE_MAP[metric] && def?.healthKitIdentifier) {
        supported.push(metric);
      } else {
        unsupported.push({
          metric,
          status: 'not_supported_by_os',
          note: 'Apple HealthKit does not define a standard quantity type for this metric.'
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

    const { plugin } = getCapacitorRuntime();
    const readTypes = supported
      .map(m => HEALTHKIT_PLUGIN_TYPE_MAP[m])
      .filter((t): t is string => Boolean(t));

    if (plugin?.requestAuthorization) {
      await plugin.requestAuthorization({ read: readTypes, write: [] });
    }

    // By Apple privacy design, HealthKit does not disclose whether read permission was granted or denied.
    return {
      granted: supported,
      denied: [],
      unsupported,
      platformNote:
        'Apple HealthKit read authorization requested. Note: iOS does not expose read denial status to apps — confirm AFit Health (Me → Sync health report) and Wellness_OS are enabled under iPhone Settings → Health → Data Access & Devices.'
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
    return {
      granted: supported,
      denied: [],
      unsupported,
      platformNote:
        'iOS HealthKit privacy rules do not report read-permission revocation directly; empty sync responses will prompt you to verify iPhone Health settings.'
    };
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
        availability.reason || 'Apple HealthKit is unavailable in this runtime environment.'
      );
    }

    const { plugin } = getCapacitorRuntime();
    if (!plugin) {
      throw new Error('Native Apple HealthKit plugin is not installed.');
    }

    const samples: AFitRawSample[] = [];
    const unavailableMetrics: MetricSupportStatus[] = [...unsupported];

    for (const metric of supported) {
      const dataType = HEALTHKIT_PLUGIN_TYPE_MAP[metric];
      const def = AFIT_METRIC_MAP[metric];
      if (!dataType) continue;

      let rawItems: Array<{
        id?: string;
        uuid?: string;
        value: number;
        unit?: string;
        startDate?: string;
        sourceName?: string;
        sourceBundleId?: string;
        sourceId?: string;
        deviceModel?: string;
      }> = [];

      if (plugin.queryRecords) {
        const res = await plugin.queryRecords({
          dataType,
          startDate: params.windowStart,
          endDate: params.windowEnd,
          limit: 500
        });
        rawItems = res?.records || [];
      } else if (plugin.readSamples) {
        const res = await plugin.readSamples({
          dataType,
          startDate: params.windowStart,
          endDate: params.windowEnd
        });
        rawItems = res?.samples || [];
      }

      if (rawItems.length === 0) {
        unavailableMetrics.push({
          metric,
          status: 'no_records_in_range',
          platformTypeName: def.healthKitIdentifier,
          note: 'No Apple Health samples found in this time window (either AFit has not exported this metric yet or read access is off).'
        });
        continue;
      }

      for (const item of rawItems) {
        if (!item.startDate || typeof item.value !== 'number') continue;
        samples.push({
          metric,
          value: item.value,
          unit: item.unit || (metric === 'bodyFatPct' ? 'fraction' : def.canonicalUnit),
          measuredAt: item.startDate,
          externalId: item.uuid || item.id,
          sourceAppName: item.sourceName || 'AFit Health (Apple Health)',
          sourceAppIdentifier: item.sourceBundleId || item.sourceId,
          sourceDeviceModel: item.deviceModel,
          originalType: def.healthKitIdentifier
        });
      }
    }

    const platformNotice =
      samples.length === 0
        ? 'No new Apple Health body composition samples returned. Confirm AFit Health → Me → Sync health report is enabled and Wellness_OS read access is toggled on in iPhone Settings → Health → Data Access & Devices.'
        : undefined;

    return {
      samples,
      unavailableMetrics,
      platformNotice
    };
  }
}

export const iosHealthKitAdapter = new IOSHealthKitAdapter();
