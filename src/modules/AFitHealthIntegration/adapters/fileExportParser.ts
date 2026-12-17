import { AFIT_METRIC_CATALOG, AFIT_METRIC_MAP } from '../config';
import { AFitMetricKey, AFitRawSample, MetricSupportStatus } from '../types';

export interface ParsedExportResult {
  format: 'afit_csv' | 'apple_health_xml' | 'health_connect_json';
  samples: AFitRawSample[];
  unavailableMetrics: MetricSupportStatus[];
  detectedProfiles: string[];
  warnings: string[];
}

/**
 * Maps common CSV header aliases (AFit exports, Health Export CSV, Vitalina CSV, etc.)
 * to canonical AFitMetricKey values.
 */
const CSV_HEADER_ALIASES: Array<{ metric: AFitMetricKey; patterns: RegExp[]; defaultUnit: string }> = [
  { metric: 'weightKg', patterns: [/^weight/i, /^body\s*weight/i, /^body\s*mass$/i], defaultUnit: 'kg' },
  { metric: 'bmi', patterns: [/^bmi/i, /^body\s*mass\s*index/i], defaultUnit: 'kg/m²' },
  { metric: 'bodyFatPct', patterns: [/body\s*fat\s*%?/i, /^fat\s*rate/i, /^fat\s*%/i, /^pbf/i], defaultUnit: '%' },
  { metric: 'fatMassKg', patterns: [/^fat\s*mass/i, /^body\s*fat\s*mass/i], defaultUnit: 'kg' },
  { metric: 'leanBodyMassKg', patterns: [/lean\s*body\s*mass/i, /^lean\s*mass/i, /^fat[-\s]*free/i], defaultUnit: 'kg' },
  { metric: 'muscleMassKg', patterns: [/^muscle\s*mass/i, /^muscle\s*\(kg\)/i, /^muscle$/i], defaultUnit: 'kg' },
  { metric: 'skeletalMuscleMassKg', patterns: [/skeletal\s*muscle\s*(mass|\(kg\))?/i, /^smm/i], defaultUnit: 'kg' },
  { metric: 'skeletalMusclePct', patterns: [/skeletal\s*muscle\s*%/i, /muscle\s*rate/i], defaultUnit: '%' },
  { metric: 'bodyWaterPct', patterns: [/body\s*water\s*%/i, /^water\s*%/i, /^water\s*rate/i, /^moisture/i, /^body\s*water$/i], defaultUnit: '%' },
  { metric: 'bodyWaterKg', patterns: [/body\s*water\s*(mass|\(kg\))/i, /^tbw\s*\(kg\)/i], defaultUnit: 'kg' },
  { metric: 'boneMassKg', patterns: [/bone\s*mass/i, /^bone/i], defaultUnit: 'kg' },
  { metric: 'visceralFatLevel', patterns: [/visceral\s*fat/i], defaultUnit: 'index' },
  { metric: 'basalMetabolicRateKcal', patterns: [/^bmr/i, /basal\s*metabolic/i], defaultUnit: 'kcal/day' }
];

const APPLE_XML_TYPE_MAP: Record<string, { metric: AFitMetricKey; fallbackUnit: string }> = {
  HKQuantityTypeIdentifierBodyMass: { metric: 'weightKg', fallbackUnit: 'kg' },
  HKQuantityTypeIdentifierBodyMassIndex: { metric: 'bmi', fallbackUnit: 'kg/m²' },
  HKQuantityTypeIdentifierBodyFatPercentage: { metric: 'bodyFatPct', fallbackUnit: 'fraction' },
  HKQuantityTypeIdentifierLeanBodyMass: { metric: 'leanBodyMassKg', fallbackUnit: 'kg' },
  HKQuantityTypeIdentifierBasalEnergyBurned: { metric: 'basalMetabolicRateKcal', fallbackUnit: 'kcal/day' }
};

function parseCsvRow(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function detectUnitFromHeaderOrCell(header: string, rawCell: string, fallback: string): string {
  const combined = `${header} ${rawCell}`.toLowerCase();
  if (/\blbs?\b|\bpounds?\b/.test(combined)) return 'lb';
  if (/\bkj\b/.test(combined)) return 'kj';
  if (/%/.test(combined)) return '%';
  if (/\bkg\b/.test(combined)) return 'kg';
  return fallback;
}

function parseNumericCell(rawCell: string): number | null {
  const cleaned = rawCell.replace(/,/g, '').match(/-?\d+(\.\d+)?/);
  if (!cleaned) return null;
  const num = Number(cleaned[0]);
  return Number.isFinite(num) ? num : null;
}

function parseTimestamp(rawDate: string, rawTime?: string): string | null {
  const combined = rawTime ? `${rawDate.trim()} ${rawTime.trim()}` : rawDate.trim();
  if (!combined) return null;
  const parsed = new Date(combined);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString();
  }
  // Support YYYY/MM/DD or DD/MM/YYYY fallback
  const slashMatch = combined.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(.*)$/);
  if (slashMatch) {
    const [, d, m, y, rest] = slashMatch;
    const isoCandidate = new Date(`${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}${rest || ''}`);
    if (!Number.isNaN(isoCandidate.getTime())) return isoCandidate.toISOString();
  }
  return null;
}

function parseCsvExport(text: string): ParsedExportResult {
  const lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error('CSV file must include a header row and at least one measurement row.');
  }

  const headers = parseCsvRow(lines[0]);
  const dateIdx = headers.findIndex(h => /date|time|timestamp|measured/i.test(h));
  const timeIdx = headers.findIndex((h, idx) => idx !== dateIdx && /^time$/i.test(h));
  const profileIdx = headers.findIndex(h => /profile|user|member|name|person/i.test(h));
  const sourceIdx = headers.findIndex(h => /source|device|scale|app/i.test(h));

  if (dateIdx < 0) {
    throw new Error(
      'Could not find a Date/Timestamp column in the uploaded CSV. Include a "Date" or "Measured At" column so original measurement timestamps are preserved.'
    );
  }

  const metricCols: Array<{ index: number; metric: AFitMetricKey; header: string; defaultUnit: string }> = [];
  headers.forEach((h, index) => {
    if (index === dateIdx || index === timeIdx || index === profileIdx || index === sourceIdx) return;
    for (const alias of CSV_HEADER_ALIASES) {
      if (alias.patterns.some(p => p.test(h))) {
        if (!metricCols.some(c => c.metric === alias.metric)) {
          metricCols.push({ index, metric: alias.metric, header: h, defaultUnit: alias.defaultUnit });
        }
        break;
      }
    }
  });

  if (metricCols.length === 0) {
    throw new Error(
      'No recognized body composition columns found (e.g., Weight, BMI, Body Fat %, Muscle Mass, Body Water %, Bone Mass, Visceral Fat, BMR).'
    );
  }

  const samples: AFitRawSample[] = [];
  const profileSet = new Set<string>();
  const warnings: string[] = [];

  for (let r = 1; r < lines.length; r++) {
    const cells = parseCsvRow(lines[r]);
    const measuredAt = parseTimestamp(cells[dateIdx] || '', timeIdx >= 0 ? cells[timeIdx] : undefined);
    if (!measuredAt) {
      warnings.push(`Row ${r + 1}: skipped due to unrecognized date/timestamp.`);
      continue;
    }

    const profileLabel = profileIdx >= 0 ? cells[profileIdx]?.trim() || undefined : undefined;
    if (profileLabel) profileSet.add(profileLabel);

    const sourceLabel = sourceIdx >= 0 ? cells[sourceIdx]?.trim() || 'AFit Health (CSV Export)' : 'AFit Health (CSV Export)';

    for (const col of metricCols) {
      const cell = cells[col.index] || '';
      if (!cell || cell === '-' || cell === '—') continue;
      const value = parseNumericCell(cell);
      if (value === null) continue;

      samples.push({
        metric: col.metric,
        value,
        unit: detectUnitFromHeaderOrCell(col.header, cell, col.defaultUnit),
        measuredAt,
        sourceAppName: sourceLabel,
        sourceProfileLabel: profileLabel,
        originalType: col.header
      });
    }
  }

  const presentMetrics = new Set(samples.map(s => s.metric));
  const unavailableMetrics: MetricSupportStatus[] = AFIT_METRIC_CATALOG.filter(
    m => !presentMetrics.has(m.key)
  ).map(m => ({
    metric: m.key,
    status: 'not_exported_by_afit',
    note: 'Column not present or empty in uploaded CSV export.'
  }));

  return {
    format: 'afit_csv',
    samples,
    unavailableMetrics,
    detectedProfiles: Array.from(profileSet),
    warnings
  };
}

function parseAppleHealthXml(text: string): ParsedExportResult {
  const parser = new DOMParser();
  const doc = parser.parseFromString(text, 'application/xml');
  if (doc.querySelector('parsererror')) {
    throw new Error('Invalid Apple Health XML file.');
  }

  const recordNodes = Array.from(doc.getElementsByTagName('Record'));
  const samples: AFitRawSample[] = [];
  const warnings: string[] = [];

  for (const node of recordNodes) {
    const type = node.getAttribute('type') || '';
    const mapping = APPLE_XML_TYPE_MAP[type];
    if (!mapping) continue;

    const rawVal = Number(node.getAttribute('value'));
    const startDate = node.getAttribute('startDate') || '';
    const unit = node.getAttribute('unit') || mapping.fallbackUnit;
    const sourceName = node.getAttribute('sourceName') || 'Apple Health Export';
    const measuredAt = parseTimestamp(startDate);

    if (!Number.isFinite(rawVal) || !measuredAt) continue;

    samples.push({
      metric: mapping.metric,
      value: rawVal,
      unit,
      measuredAt,
      sourceAppName: sourceName,
      originalType: type
    });
  }

  if (samples.length === 0) {
    warnings.push(
      'No supported body composition records (Weight, BMI, Body Fat %, Lean Body Mass, Basal Energy) were found in this Apple Health XML export.'
    );
  }

  const presentMetrics = new Set(samples.map(s => s.metric));
  const unavailableMetrics: MetricSupportStatus[] = AFIT_METRIC_CATALOG.filter(
    m => !presentMetrics.has(m.key)
  ).map(m => ({
    metric: m.key,
    status: m.healthKitIdentifier ? 'not_exported_by_afit' : 'not_supported_by_os',
    platformTypeName: m.healthKitIdentifier,
    note: m.healthKitIdentifier
      ? 'Not present in uploaded Apple Health XML export.'
      : 'Apple HealthKit does not define a standard quantity type for this metric.'
  }));

  return {
    format: 'apple_health_xml',
    samples,
    unavailableMetrics,
    detectedProfiles: [],
    warnings
  };
}

function parseHealthConnectJson(text: string): ParsedExportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('Invalid JSON file.');
  }

  const rawArray = Array.isArray(parsed)
    ? parsed
    : Array.isArray((parsed as { records?: unknown[] })?.records)
    ? (parsed as { records: unknown[] }).records
    : [];

  const samples: AFitRawSample[] = [];
  const profileSet = new Set<string>();
  const warnings: string[] = [];

  for (const entry of rawArray) {
    if (!entry || typeof entry !== 'object') continue;
    const rec = entry as Record<string, unknown>;
    const measuredAt = parseTimestamp(
      String(rec.measuredAt || rec.time || rec.startDate || rec.date || '')
    );
    if (!measuredAt) continue;

    const sourceAppName = String(rec.sourceAppName || rec.sourceName || rec.dataOrigin || 'AFit Health (JSON Export)');
    const sourceProfileLabel = rec.profileName ? String(rec.profileName) : undefined;
    if (sourceProfileLabel) profileSet.add(sourceProfileLabel);

    for (const def of AFIT_METRIC_CATALOG) {
      const val = rec[def.key];
      if (typeof val === 'number' && Number.isFinite(val)) {
        samples.push({
          metric: def.key,
          value: val,
          unit: String(rec[`${def.key}Unit`] || def.canonicalUnit),
          measuredAt,
          externalId: rec.id ? `${String(rec.id)}:${def.key}` : undefined,
          sourceAppName,
          sourceProfileLabel,
          originalType: def.healthConnectRecord || def.key
        });
      }
    }
  }

  if (samples.length === 0) {
    warnings.push('No recognized body composition metric keys were found in the uploaded JSON file.');
  }

  const presentMetrics = new Set(samples.map(s => s.metric));
  const unavailableMetrics: MetricSupportStatus[] = AFIT_METRIC_CATALOG.filter(
    m => !presentMetrics.has(m.key)
  ).map(m => ({
    metric: m.key,
    status: 'not_exported_by_afit',
    note: 'Not included in uploaded JSON export.'
  }));

  return {
    format: 'health_connect_json',
    samples,
    unavailableMetrics,
    detectedProfiles: Array.from(profileSet),
    warnings
  };
}

/**
 * Parses a real uploaded AFit CSV, Apple Health XML, or Health Connect JSON export.
 * Never fabricates measurements.
 */
export function parseHealthExportFile(fileName: string, content: string): ParsedExportResult {
  const lower = fileName.toLowerCase();
  const trimmed = content.trim();

  if (lower.endsWith('.xml') || trimmed.startsWith('<?xml') || trimmed.startsWith('<HealthData')) {
    return parseAppleHealthXml(content);
  }
  if (lower.endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return parseHealthConnectJson(content);
  }
  return parseCsvExport(content);
}

/**
 * Generates an empty AFit CSV header template so users exporting from Excel/AFit
 * know the exact supported column names (no fabricated patient rows).
 */
export function buildBlankAFitCsvTemplate(): string {
  const headers = [
    'Measured At (YYYY-MM-DD HH:mm)',
    'Profile Name',
    'Source Device',
    'Weight (kg)',
    'BMI',
    'Body Fat (%)',
    'Fat Mass (kg)',
    'Lean Body Mass (kg)',
    'Muscle Mass (kg)',
    'Skeletal Muscle Mass (kg)',
    'Body Water (%)',
    'Bone Mass (kg)',
    'Visceral Fat',
    'BMR (kcal/day)'
  ];
  return `${headers.join(',')}\n`;
}

export function getMetricLabel(metric: AFitMetricKey): string {
  return AFIT_METRIC_MAP[metric]?.label || metric;
}
