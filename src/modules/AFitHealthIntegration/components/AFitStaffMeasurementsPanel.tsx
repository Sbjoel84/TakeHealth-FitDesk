import React, { useEffect, useRef, useState } from 'react';
import {
  Bluetooth,
  CheckCircle2,
  Cloud,
  Download,
  Info,
  LogIn,
  Upload,
  AlertTriangle
} from 'lucide-react';
import { AFIT_BIA_DISCLAIMER, AFIT_INTEGRATION_ENABLED, AFIT_METRIC_CATALOG } from '../config';
import { buildBlankAFitCsvTemplate } from '../adapters/fileExportParser';
import { defaultAFitSyncManager, MemberIdentityContext } from '../syncManager';
import { AFitBodyCompositionRecord, AFitDeviceConnection } from '../types';
import {
  signInWithGoogleForCloudSync,
  subscribeCloudAuth
} from '../cloud/firebaseClient';
import {
  appendCloudSyncLog,
  saveCloudRecords,
  subscribeMemberCloudAFitForStaff,
  upsertCloudConnection
} from '../cloud/firestoreRepository';

interface AFitStaffMeasurementsPanelProps {
  memberId: string;
  memberNumber?: string;
  memberName: string;
  identity?: MemberIdentityContext;
  onRecordImported?: (record: AFitBodyCompositionRecord) => void;
}

function formatDateTime(iso?: string): string {
  if (!iso) return 'Never';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

/**
 * Real-time additive panel for Trainers & Clinic Staff.
 * Streams confirmed AFit home BIA scale imports from Cloud Firestore alongside local cache,
 * separates them from clinical assessments, and allows Coaches to import AFit export files on behalf of a client.
 */
export const AFitStaffMeasurementsPanel: React.FC<AFitStaffMeasurementsPanelProps> = ({
  memberId,
  memberNumber,
  memberName,
  identity,
  onRecordImported
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [cloudEmail, setCloudEmail] = useState<string | null>(null);
  const [cloudUid, setCloudUid] = useState<string | null>(null);
  const [cloudConnection, setCloudConnection] = useState<AFitDeviceConnection | null>(null);
  const [cloudRecords, setCloudRecords] = useState<AFitBodyCompositionRecord[]>([]);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [localVersion, setLocalVersion] = useState(0);
  const [importStatus, setImportStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  useEffect(() => {
    const unsub = subscribeCloudAuth(user => {
      setCloudEmail(user?.email || null);
      setCloudUid(user?.uid || null);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!cloudUid || !memberNumber) {
      setCloudConnection(null);
      setCloudRecords([]);
      setLoadingCloud(false);
      return;
    }

    setLoadingCloud(true);
    let firstSnap = true;
    const unsub = subscribeMemberCloudAFitForStaff({
      memberNumber,
      onConnection: conn => {
        setCloudConnection(conn);
      },
      onRecords: recs => {
        setCloudRecords(recs);
        if (firstSnap) {
          firstSnap = false;
          setLoadingCloud(false);
        }
      },
      onError: () => {
        setLoadingCloud(false);
      }
    });

    const fallbackTimer = setTimeout(() => setLoadingCloud(false), 1800);
    return () => {
      clearTimeout(fallbackTimer);
      unsub();
    };
  }, [cloudUid, memberNumber]);

  if (!AFIT_INTEGRATION_ENABLED) return null;

  void localVersion;
  const localConnection = defaultAFitSyncManager.getConnection(memberId);
  const activeConnection = cloudConnection || localConnection;
  const localConfirmed = defaultAFitSyncManager
    .getRecords(memberId)
    .filter(r => r.ownershipStatus === 'confirmed');

  // Merge cloud + local confirmed records by dedupKey/id
  const mergedMap = new Map<string, AFitBodyCompositionRecord>();
  for (const r of localConfirmed) mergedMap.set(r.dedupKey || r.id, r);
  for (const r of cloudRecords) mergedMap.set(r.dedupKey || r.id, r);
  const confirmedRecords = Array.from(mergedMap.values()).sort((a, b) =>
    b.measuredAt.localeCompare(a.measuredAt)
  );
  const latestRecord = confirmedRecords[0] || null;

  const handleStaffCloudSignIn = async () => {
    try {
      await signInWithGoogleForCloudSync();
    } catch (err) {
      console.warn('[AFitStaff] Cloud sign-in cancelled or failed:', err);
    }
  };

  const handleDownloadTemplate = () => {
    const csv = buildBlankAFitCsvTemplate();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `afit_${(memberNumber || memberName).replace(/\s+/g, '_')}_template.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const resolvedIdentity: MemberIdentityContext = identity || {
      userId: cloudUid || memberId,
      memberId,
      memberNumber: memberNumber || memberId,
      fullName: memberName
    };

    setIsImporting(true);
    setImportStatus(null);
    try {
      const text = await file.text();
      const res = defaultAFitSyncManager.importHealthExportFile(resolvedIdentity, file.name, text);
      setLocalVersion(v => v + 1);

      if (cloudUid) {
        const cloudConnId = await upsertCloudConnection(res.connection);
        await saveCloudRecords([...res.newlyConfirmed, ...res.newlyPendingReview]);
        await appendCloudSyncLog(res.log, cloudConnId);
      }

      if (res.newlyConfirmed.length > 0 && onRecordImported) {
        onRecordImported(res.newlyConfirmed[0]);
      }

      setImportStatus({
        type: 'success',
        message: `Imported ${res.log.recordsImported} confirmed AFit reading(s) for ${memberName}${
          res.log.duplicatesSkipped > 0 ? ` (${res.log.duplicatesSkipped} duplicate(s) skipped)` : ''
        }.`
      });
    } catch (err) {
      setImportStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to parse uploaded AFit export file.'
      });
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-4">
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,.xml,.json,text/csv,application/xml,application/json"
        onChange={handleImportFile}
        className="hidden"
      />

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-xl bg-emerald-100 dark:bg-emerald-950/70 p-2.5 text-[#086938] dark:text-[#82C326] shrink-0">
            <Bluetooth className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
              AFit Smart Scale Synced Readings (Home BIA &amp; Wellness)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Real-time measurements synced by {memberName} — kept separate from clinical onboarding assessments.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {cloudEmail ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 dark:bg-blue-950/60 px-3 py-1 text-[11px] font-bold text-blue-700 dark:text-blue-300">
              <Cloud className="h-3.5 w-3.5" />
              {loadingCloud ? 'Syncing Cloud DB...' : `Live Cloud DB (${cloudRecords.length} records)`}
            </span>
          ) : (
            <button
              type="button"
              onClick={handleStaffCloudSignIn}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 px-3 py-1.5 text-[11px] font-bold text-blue-800 dark:text-blue-300 cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Sign in for Cloud Readings</span>
            </button>
          )}

          <span
            className={`rounded-full px-3 py-1 text-[11px] font-bold ${
              activeConnection?.status === 'connected' || confirmedRecords.length > 0
                ? 'bg-emerald-100 dark:bg-emerald-950 text-[#086938] dark:text-[#82C326]'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
            }`}
          >
            {activeConnection?.status === 'connected'
              ? `Connected • Last sync ${formatDateTime(activeConnection.lastSyncAt)}`
              : confirmedRecords.length > 0
              ? `Latest Reading • ${formatDateTime(confirmedRecords[0].measuredAt)}`
              : 'No AFit Scale Synced Yet'}
          </span>

          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            title="Download Blank AFit CSV Template"
          >
            <Download className="h-3.5 w-3.5" />
            <span>CSV Template</span>
          </button>

          <button
            type="button"
            disabled={isImporting}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#086938] hover:bg-[#064e29] disabled:opacity-60 px-3 py-1.5 text-[11px] font-black text-white cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>{isImporting ? 'Importing...' : 'Import AFit Report'}</span>
          </button>
        </div>
      </div>

      {importStatus && (
        <div
          className={`flex items-center gap-2 rounded-xl border p-3 text-xs font-bold ${
            importStatus.type === 'success'
              ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-[#086938] dark:text-[#82C326]'
              : 'border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
          }`}
        >
          {importStatus.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          )}
          <span>{importStatus.message}</span>
        </div>
      )}

      {latestRecord && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {AFIT_METRIC_CATALOG.filter(m => latestRecord[m.key] !== undefined)
            .slice(0, 6)
            .map(m => (
              <div
                key={m.key}
                className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3"
              >
                <span className="text-[10px] font-bold uppercase text-slate-400">{m.shortLabel}</span>
                <p className="text-base font-black text-slate-900 dark:text-white mt-0.5">
                  {latestRecord[m.key]}{' '}
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {m.canonicalUnit}
                  </span>
                </p>
              </div>
            ))}
        </div>
      )}

      {confirmedRecords.length === 0 ? (
        <p className="text-xs text-slate-400 py-5 text-center rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700">
          No confirmed AFit Smart Scale measurements synced for {memberName} yet. The client can sync from their Client Portal, or you can click <strong>Import AFit Report</strong> above to upload a CSV/XML/JSON export.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] font-bold uppercase text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-2.5 pl-4 pr-2">Original Measurement Date</th>
                <th className="px-2 py-2.5">Weight</th>
                <th className="px-2 py-2.5">BMI</th>
                <th className="px-2 py-2.5">Body Fat %</th>
                <th className="px-2 py-2.5">Muscle / Lean Mass</th>
                <th className="px-2 py-2.5">Water / Bone / Visceral / BMR</th>
                <th className="py-2.5 pl-2 pr-4">Source &amp; Method</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {confirmedRecords.slice(0, 12).map(rec => (
                <tr key={rec.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 pl-4 pr-2 font-mono font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                    {formatDateTime(rec.measuredAt)}
                  </td>
                  <td className="px-2 py-2.5 font-mono font-bold text-slate-900 dark:text-white">
                    {rec.weightKg !== undefined ? `${rec.weightKg} kg` : '—'}
                  </td>
                  <td className="px-2 py-2.5 font-mono text-slate-700 dark:text-slate-300">
                    {rec.bmi !== undefined ? rec.bmi : '—'}
                  </td>
                  <td className="px-2 py-2.5 font-mono font-bold text-amber-700 dark:text-amber-400">
                    {rec.bodyFatPct !== undefined ? `${rec.bodyFatPct}%` : '—'}
                  </td>
                  <td className="px-2 py-2.5 font-mono font-bold text-[#15803D] dark:text-[#82C326]">
                    {rec.muscleMassKg !== undefined
                      ? `${rec.muscleMassKg} kg`
                      : rec.skeletalMuscleMassKg !== undefined
                      ? `${rec.skeletalMuscleMassKg} kg`
                      : rec.leanBodyMassKg !== undefined
                      ? `${rec.leanBodyMassKg} kg`
                      : '—'}
                  </td>
                  <td className="px-2 py-2.5 text-[11px] text-slate-600 dark:text-slate-300">
                    {[
                      rec.bodyWaterPct !== undefined ? `Water ${rec.bodyWaterPct}%` : null,
                      rec.bodyWaterKg !== undefined ? `Water ${rec.bodyWaterKg}kg` : null,
                      rec.boneMassKg !== undefined ? `Bone ${rec.boneMassKg}kg` : null,
                      rec.visceralFatLevel !== undefined ? `Visceral ${rec.visceralFatLevel}` : null,
                      rec.basalMetabolicRateKcal !== undefined ? `BMR ${rec.basalMetabolicRateKcal} kcal` : null
                    ]
                      .filter(Boolean)
                      .join(' • ') || '—'}
                  </td>
                  <td className="py-2.5 pl-2 pr-4 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">{rec.sourceAppName}</span>
                    <span className="block text-[10px]">{rec.measurementMethod}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex items-start gap-2 rounded-xl bg-slate-50 dark:bg-slate-800/50 p-3 text-[11px] text-slate-500 dark:text-slate-400">
        <Info className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
        <p>{AFIT_BIA_DISCLAIMER}</p>
      </div>
    </div>
  );
};
