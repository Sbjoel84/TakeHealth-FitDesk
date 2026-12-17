import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bluetooth,
  CheckCircle2,
  Clock,
  Cloud,
  CloudOff,
  Download,
  History,
  Info,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Unplug,
  Upload,
  Users,
  X
} from 'lucide-react';
import {
  AFIT_BIA_DISCLAIMER,
  AFIT_METRIC_CATALOG,
  AFIT_VENDOR_SDK_NOTE,
  DEFAULT_REQUESTED_METRICS,
  PLATFORM_SETUP_GUIDES,
  getPlatformCapabilityBaseline
} from '../config';
import { buildBlankAFitCsvTemplate } from '../adapters/fileExportParser';
import { MemberIdentityContext } from '../syncManager';
import {
  AFitBodyCompositionRecord,
  AFitMetricKey,
  AFitPlatform,
  AndroidCompatibilityStatus
} from '../types';
import { useAFitSync } from '../useAFitSync';

interface AFitConnectedDevicesPanelProps {
  identity: MemberIdentityContext;
  onSaveAfitProfileId?: (afitProfileId: string) => void;
  onRecordConfirmed?: (record: AFitBodyCompositionRecord) => void;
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

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function platformLabel(platform: AFitPlatform): string {
  if (platform === 'ios_healthkit') return 'iPhone · Apple HealthKit';
  if (platform === 'android_health_connect') return 'Android · Health Connect';
  return 'AFit Export Upload';
}

export const AFitConnectedDevicesPanel: React.FC<AFitConnectedDevicesPanelProps> = ({
  identity,
  onSaveAfitProfileId,
  onRecordConfirmed
}) => {
  const {
    enabled,
    connection,
    confirmedRecords,
    pendingReviewRecords,
    syncLogs,
    availability,
    isSyncing,
    feedback,
    clearFeedback,
    cloudAuthReady,
    cloudUser,
    cloudOnline,
    isCloudAuthLoading,
    signInCloud,
    signOutCloud,
    connect,
    synchronizeNow,
    importExportFile,
    updatePreferences,
    refreshPermissions,
    confirmPendingRecord,
    rejectPendingRecord,
    disconnect
  } = useAFitSync({ identity, onRecordConfirmed });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showConnectSetup, setShowConnectSetup] = useState(false);
  const [selectedPlatform, setSelectedPlatform] = useState<AFitPlatform>('ios_healthkit');
  const [draftMetrics, setDraftMetrics] = useState<AFitMetricKey[]>(DEFAULT_REQUESTED_METRICS);
  const [draftAutoSync, setDraftAutoSync] = useState(true);
  const [draftBgSync, setDraftBgSync] = useState(false);
  const [draftSharedScale, setDraftSharedScale] = useState(false);

  const [activeSubPanel, setActiveSubPanel] = useState<
    'none' | 'permissions' | 'history' | 'upload'
  >('none');
  const [confirmingDisconnect, setConfirmingDisconnect] = useState(false);
  const [afitIdInput, setAfitIdInput] = useState(identity.afitProfileId || '');
  const [handshakeNotice, setHandshakeNotice] = useState<string | null>(null);

  useEffect(() => {
    setAfitIdInput(identity.afitProfileId || '');
  }, [identity.afitProfileId, identity.memberId]);

  if (!enabled) return null;

  const isConnected = Boolean(connection && connection.status !== 'disconnected');
  const activePlatform: AFitPlatform = connection?.platform || selectedPlatform;
  const latestRecord = confirmedRecords[0] || null;

  const toggleDraftMetric = (key: AFitMetricKey) => {
    setDraftMetrics(prev =>
      prev.includes(key) ? prev.filter(m => m !== key) : [...prev, key]
    );
  };

  const toggleLiveMetric = (key: AFitMetricKey) => {
    if (!connection) return;
    const next = connection.requestedMetrics.includes(key)
      ? connection.requestedMetrics.filter(m => m !== key)
      : [...connection.requestedMetrics, key];
    updatePreferences({ requestedMetrics: next });
  };

  const handleDownloadTemplate = () => {
    const csv = buildBlankAFitCsvTemplate();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'afit_body_composition_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await importExportFile(file);
    e.target.value = '';
  };

  // Build SVG progress points from confirmed records (oldest -> newest, max 12 points)
  const chartPoints = [...confirmedRecords]
    .filter(r => typeof r.weightKg === 'number')
    .slice(0, 12)
    .reverse();

  const renderTrendChart = () => {
    if (chartPoints.length < 2) return null;
    const weights = chartPoints.map(p => p.weightKg as number);
    const minW = Math.min(...weights) - 1;
    const maxW = Math.max(...weights) + 1;
    const range = Math.max(1, maxW - minW);

    const width = 460;
    const height = 120;
    const padX = 24;
    const padY = 18;

    const coords = chartPoints.map((p, idx) => {
      const x = padX + (idx / (chartPoints.length - 1)) * (width - padX * 2);
      const y = height - padY - (((p.weightKg as number) - minW) / range) * (height - padY * 2);
      return { x, y, rec: p };
    });

    const polyline = coords.map(c => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');

    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-black text-slate-800 dark:text-slate-100">
            AFit Weight Trend ({chartPoints.length} verified weigh-ins)
          </span>
          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
            {formatShortDate(chartPoints[0].measuredAt)} → {formatShortDate(chartPoints[chartPoints.length - 1].measuredAt)}
          </span>
        </div>
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-32 overflow-visible">
          <polyline
            fill="none"
            stroke="#15803D"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={polyline}
          />
          {coords.map((c, idx) => (
            <g key={c.rec.id}>
              <circle cx={c.x} cy={c.y} r="4" fill="#82C326" stroke="#086938" strokeWidth="1.5" />
              {(idx === 0 || idx === coords.length - 1 || coords.length <= 6) && (
                <text
                  x={c.x}
                  y={c.y - 8}
                  textAnchor="middle"
                  className="fill-slate-600 dark:fill-slate-300 text-[9px] font-bold"
                >
                  {c.rec.weightKg}kg
                </text>
              )}
            </g>
          ))}
        </svg>
      </div>
    );
  };

  const capabilityBaseline = getPlatformCapabilityBaseline(activePlatform);
  const activeAvail = availability[activePlatform];

  return (
    <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xs space-y-5">
      {/* Hidden File Input for Export Fallback */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,.xml,.json,text/csv,application/xml,application/json"
        onChange={handleFileSelected}
        className="hidden"
      />

      {/* Cloud Database Sync Bar (Phone Health Hub -> Cloud Firestore -> Wellness_OS Web) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-blue-200/80 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/20 px-4 py-3 text-xs">
        <div className="flex items-start gap-2.5">
          <div className="rounded-xl bg-blue-100 dark:bg-blue-950 p-2 text-blue-700 dark:text-blue-300 shrink-0">
            {cloudOnline ? <Cloud className="h-4 w-4" /> : <CloudOff className="h-4 w-4" />}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-black text-slate-900 dark:text-white">
                Cloud Database Sync (Phone Health Hub → Web App)
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                  cloudUser
                    ? 'bg-emerald-100 dark:bg-emerald-950 text-[#086938] dark:text-[#82C326]'
                    : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {cloudUser ? `Live Cloud DB • ${cloudUser.email}` : 'Local Only (Sign In for Cloud Sync)'}
              </span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
              {cloudUser
                ? `Real-time Firestore sync active for Member ${identity.memberNumber}. Readings uploaded from your phone or synced via Apple Health / Health Connect stream straight into your web profile.`
                : 'Sign in with Google to activate real-time Cloud Firestore sync so AFit scale readings from your phone automatically appear across web and coach portals.'}
            </p>
          </div>
        </div>

        <div className="shrink-0">
          {cloudUser ? (
            <button
              type="button"
              onClick={signOutCloud}
              disabled={isCloudAuthLoading}
              className="flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out Cloud</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={signInCloud}
              disabled={!cloudAuthReady || isCloudAuthLoading}
              className="flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 px-3.5 py-2 text-xs font-black text-white shadow-xs cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>{isCloudAuthLoading ? 'Connecting...' : 'Sign in with Google'}</span>
            </button>
          )}
        </div>
      </div>

      {/* AFit Profile ID & Hub Handshake Bar */}
      <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-4 space-y-2.5 text-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="font-black text-slate-900 dark:text-white">
              AFit Profile ID &amp; Cloud Hub Handshake
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
              Enter your AFit App Profile ID or username to link and auto-match your body composition readings from Apple Health, Health Connect, or AFit Export uploads.
            </p>
          </div>
          {identity.afitProfileId && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950 px-2.5 py-1 text-[10px] font-mono font-black text-[#086938] dark:text-[#82C326] shrink-0">
              Linked ID: {identity.afitProfileId}
            </span>
          )}
        </div>

        <form
          onSubmit={async e => {
            e.preventDefault();
            const cleanId = afitIdInput.trim();
            if (!cleanId) return;
            onSaveAfitProfileId?.(cleanId);
            setHandshakeNotice(
              `AFit Profile ID "${cleanId}" saved and linked to ${identity.memberNumber}.`
            );
            if (isConnected && connection?.platform !== 'file_export') {
              await synchronizeNow('manual');
            }
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <input
            type="text"
            maxLength={120}
            value={afitIdInput}
            onChange={e => setAfitIdInput(e.target.value)}
            placeholder="Enter Client AFit Profile ID or Username (e.g. AFIT-JOHN-01)..."
            className="flex-1 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-mono font-bold text-slate-900 dark:text-white focus:border-[#086938] focus:outline-none"
          />
          <button
            type="submit"
            disabled={isSyncing || !afitIdInput.trim()}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-[#086938] hover:bg-[#064e29] disabled:opacity-50 px-4 py-2 text-xs font-black text-white shadow-xs cursor-pointer shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>Save &amp; Sync Handshake</span>
          </button>
        </form>

        {handshakeNotice && (
          <p className="text-[11px] font-bold text-[#086938] dark:text-[#82C326] flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span>{handshakeNotice}</span>
          </p>
        )}
      </div>

      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div className="flex items-start gap-3">
          <div className="rounded-2xl bg-emerald-100 dark:bg-emerald-950/70 p-2.5 text-[#086938] dark:text-[#82C326] shrink-0">
            <Bluetooth className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Connected Devices · AFit Smart Scale
              </h3>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                  connection?.status === 'connected'
                    ? 'bg-emerald-100 dark:bg-emerald-950 text-[#086938] dark:text-[#82C326]'
                    : connection?.status === 'permission_revoked'
                    ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                    : connection?.status === 'error'
                    ? 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                }`}
              >
                {connection?.status === 'connected'
                  ? `Connected · ${platformLabel(connection.platform)}`
                  : connection?.status === 'permission_revoked'
                  ? 'Permission Needed'
                  : connection?.status === 'error'
                  ? 'Sync Attention Required'
                  : 'Not Connected'}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Sync home AFit BIA scale readings into your personal Wellness_OS health record via Apple Health, Android Health Connect, or AFit report upload — without entering them twice.
            </p>
            {isConnected && connection && (
              <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-1.5 flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-[#15803D] dark:text-[#82C326]" />
                <span>
                  Last sync: <strong>{formatDateTime(connection.lastSyncAt)}</strong>
                  {connection.lastSyncTrigger ? ` (${connection.lastSyncTrigger.replace('_', ' ')})` : ''}
                </span>
              </p>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {!isConnected ? (
            <button
              onClick={() => setShowConnectSetup(prev => !prev)}
              className="flex items-center gap-1.5 rounded-xl bg-[#086938] hover:bg-[#064e29] px-4 py-2 text-xs font-black text-white shadow-xs transition-all cursor-pointer"
            >
              <Smartphone className="h-4 w-4" />
              <span>{showConnectSetup ? 'Hide Setup' : 'Connect AFit'}</span>
            </button>
          ) : (
            <>
              {connection?.platform !== 'file_export' && (
                <button
                  onClick={() => synchronizeNow('manual')}
                  disabled={isSyncing}
                  className="flex items-center gap-1.5 rounded-xl bg-[#086938] hover:bg-[#064e29] disabled:opacity-60 px-3.5 py-2 text-xs font-black text-white shadow-xs transition-all cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>{isSyncing ? 'Syncing...' : 'Sync Now'}</span>
                </button>
              )}

              <button
                onClick={() => setActiveSubPanel(prev => (prev === 'upload' ? 'none' : 'upload'))}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-all cursor-pointer ${
                  activeSubPanel === 'upload'
                    ? 'border-[#15803D] bg-emerald-50 dark:bg-emerald-950/60 text-[#086938] dark:text-[#82C326]'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload Report</span>
              </button>

              <button
                onClick={() => setActiveSubPanel(prev => (prev === 'permissions' ? 'none' : 'permissions'))}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-all cursor-pointer ${
                  activeSubPanel === 'permissions'
                    ? 'border-[#15803D] bg-emerald-50 dark:bg-emerald-950/60 text-[#086938] dark:text-[#82C326]'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Permissions</span>
              </button>

              <button
                onClick={() => setActiveSubPanel(prev => (prev === 'history' ? 'none' : 'history'))}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-all cursor-pointer ${
                  activeSubPanel === 'history'
                    ? 'border-[#15803D] bg-emerald-50 dark:bg-emerald-950/60 text-[#086938] dark:text-[#82C326]'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                <History className="h-3.5 w-3.5" />
                <span>Sync History ({syncLogs.length})</span>
              </button>

              {confirmingDisconnect ? (
                <div className="flex items-center gap-1.5 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-2.5 py-1.5 text-[11px]">
                  <span className="font-bold text-rose-700 dark:text-rose-300">Disconnect AFit?</span>
                  <button
                    onClick={() => {
                      disconnect(true);
                      setConfirmingDisconnect(false);
                      setActiveSubPanel('none');
                    }}
                    className="rounded-lg bg-rose-600 px-2 py-0.5 font-black text-white cursor-pointer"
                  >
                    Yes
                  </button>
                  <button
                    onClick={() => setConfirmingDisconnect(false)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 px-2 py-0.5 font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setConfirmingDisconnect(true)}
                  className="flex items-center gap-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/30 px-3 py-2 text-xs font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/60 cursor-pointer"
                >
                  <Unplug className="h-3.5 w-3.5" />
                  <span>Disconnect</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Inline Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-start justify-between gap-3 rounded-2xl border p-3.5 text-xs ${
            feedback.type === 'success'
              ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
              : feedback.type === 'warning'
              ? 'border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200'
              : feedback.type === 'error'
              ? 'border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200'
              : 'border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200'
          }`}
        >
          <div className="flex items-start gap-2">
            {feedback.type === 'error' || feedback.type === 'warning' ? (
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
            )}
            <p className="font-semibold leading-relaxed">{feedback.message}</p>
          </div>
          <button onClick={clearFeedback} className="opacity-70 hover:opacity-100 cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Connect AFit Guided Setup Drawer */}
      {showConnectSetup && !isConnected && (
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-slate-50/70 dark:bg-slate-800/40 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black text-slate-900 dark:text-white">
              Choose How Your AFit Scale Connects to Wellness_OS
            </h4>
            <button
              onClick={() => setShowConnectSetup(false)}
              className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              Close
            </button>
          </div>

          {/* 3 Transfer Path Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(['ios_healthkit', 'android_health_connect', 'file_export'] as AFitPlatform[]).map(p => {
              const guide = PLATFORM_SETUP_GUIDES[p];
              const isSelected = selectedPlatform === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setSelectedPlatform(p)}
                  className={`text-left rounded-2xl border p-3.5 transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#15803D] bg-white dark:bg-slate-900 ring-2 ring-[#82C326]/40'
                      : 'border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/50 hover:border-emerald-300'
                  }`}
                >
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-black ${
                      p === 'ios_healthkit'
                        ? 'bg-emerald-100 dark:bg-emerald-950 text-[#086938] dark:text-[#82C326]'
                        : p === 'android_health_connect'
                        ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                        : 'bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300'
                    }`}
                  >
                    {guide.badge}
                  </span>
                  <p className="text-xs font-black text-slate-900 dark:text-white mt-2">{guide.title}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                    {guide.steps[0]}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Setup Steps & Honest Platform Disclosure */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3">
            <p className="text-xs font-black text-slate-900 dark:text-white">
              Setup Steps — {PLATFORM_SETUP_GUIDES[selectedPlatform].title}
            </p>
            <ol className="list-decimal list-inside space-y-1 text-xs text-slate-600 dark:text-slate-300">
              {PLATFORM_SETUP_GUIDES[selectedPlatform].steps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
            <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 rounded-xl p-2.5 border border-amber-200/70 dark:border-amber-800/50">
              {PLATFORM_SETUP_GUIDES[selectedPlatform].limitationNote}
            </p>
            {activeAvail && !activeAvail.available && activeAvail.reason && (
              <p className="text-[11px] text-blue-800 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 rounded-xl p-2.5 border border-blue-200/70 dark:border-blue-800/50">
                <strong>Current Environment Notice:</strong> {activeAvail.reason}
              </p>
            )}
          </div>

          {/* Sync Mechanisms & Shared Household Mode */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={draftAutoSync}
                onChange={e => setDraftAutoSync(e.target.checked)}
                className="mt-0.5 accent-[#15803D]"
              />
              <div>
                <p className="font-bold text-slate-900 dark:text-white">Automatic on App Open</p>
                <p className="text-[11px] text-slate-500">Checks for new readings when the mobile app opens or resumes.</p>
              </div>
            </label>

            <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={draftBgSync}
                onChange={e => setDraftBgSync(e.target.checked)}
                className="mt-0.5 accent-[#15803D]"
              />
              <div>
                <p className="font-bold text-slate-900 dark:text-white">Background Sync</p>
                <p className="text-[11px] text-slate-500">Runs permitted OS background delivery where supported.</p>
              </div>
            </label>

            <label className="flex items-start gap-2.5 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/40 dark:bg-amber-950/20 p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={draftSharedScale}
                onChange={e => setDraftSharedScale(e.target.checked)}
                className="mt-0.5 accent-[#15803D]"
              />
              <div>
                <p className="font-bold text-slate-900 dark:text-white flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-amber-600" />
                  Shared Household Scale
                </p>
                <p className="text-[11px] text-slate-500">Require your confirmation before saving readings so family profiles never mix.</p>
              </div>
            </label>
          </div>

          {/* Metrics to Authorize */}
          <div className="space-y-2">
            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Authorized Read-Only Measurements ({draftMetrics.length} selected)
            </p>
            <div className="flex flex-wrap gap-1.5">
              {AFIT_METRIC_CATALOG.map(m => {
                const selected = draftMetrics.includes(m.key);
                return (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => toggleDraftMetric(m.key)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold border transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#15803D] bg-emerald-100 dark:bg-emerald-950 text-[#086938] dark:text-[#82C326]'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500'
                    }`}
                  >
                    {m.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-slate-700">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{AFIT_VENDOR_SDK_NOTE}</p>
            <button
              type="button"
              disabled={isSyncing}
              onClick={async () => {
                await connect(selectedPlatform, draftMetrics, {
                  autoSyncOnOpen: draftAutoSync,
                  backgroundSyncEnabled: draftBgSync,
                  sharedHouseholdMode: draftSharedScale
                });
                setShowConnectSetup(false);
                if (selectedPlatform === 'file_export') {
                  setActiveSubPanel('upload');
                }
              }}
              className="rounded-xl bg-[#086938] hover:bg-[#064e29] px-5 py-2 text-xs font-black text-white shadow-xs cursor-pointer"
            >
              Confirm & Connect AFit
            </button>
          </div>
        </div>
      )}

      {/* Connected Quick Controls Bar (Sync Modes + Shared Household Protection + Android Verification) */}
      {isConnected && connection && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-4 py-3 text-xs">
          <label className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={connection.autoSyncOnOpen}
              onChange={e => updatePreferences({ autoSyncOnOpen: e.target.checked })}
              className="accent-[#15803D]"
            />
            <span>Auto-Sync on Open</span>
          </label>

          <label className="flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={connection.backgroundSyncEnabled}
              onChange={e => updatePreferences({ backgroundSyncEnabled: e.target.checked })}
              className="accent-[#15803D]"
            />
            <span>Background Sync</span>
          </label>

          <label className="flex items-center gap-2 font-semibold text-amber-800 dark:text-amber-300 cursor-pointer">
            <input
              type="checkbox"
              checked={connection.sharedHouseholdMode}
              onChange={e => updatePreferences({ sharedHouseholdMode: e.target.checked })}
              className="accent-amber-600"
            />
            <span>Shared Household Scale Confirmation</span>
          </label>

          {connection.platform === 'android_health_connect' && (
            <div className="flex items-center gap-2 ml-auto">
              <span className="text-[11px] font-bold text-slate-500">Android AFit Export Check:</span>
              <select
                value={connection.androidCompatibilityStatus}
                onChange={e =>
                  updatePreferences({
                    androidCompatibilityStatus: e.target.value as AndroidCompatibilityStatus
                  })
                }
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200"
              >
                <option value="unverified">Unverified (Test Required)</option>
                <option value="verified_supported">Verified · Full Export</option>
                <option value="verified_partial">Verified · Partial Metrics</option>
                <option value="incompatible">Incompatible — Use Export Upload</option>
              </select>
            </div>
          )}

          {connection.platform !== 'file_export' && (
            <button
              onClick={() =>
                synchronizeNow(
                  'initial_historical',
                  connection.platform === 'android_health_connect' ? 30 : 90
                )
              }
              disabled={isSyncing}
              className="ml-auto text-[11px] font-bold text-[#086938] dark:text-[#82C326] hover:underline cursor-pointer"
            >
              Run Historical Lookback ({connection.platform === 'android_health_connect' ? '30d' : '90d'})
            </button>
          )}
        </div>
      )}

      {/* Sub-panel: Report / Export File Upload Fallback */}
      {activeSubPanel === 'upload' && (
        <div className="rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/40 dark:bg-blue-950/20 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-black text-slate-900 dark:text-white">
                AFit Export & Health Report Upload (Fallback — Zero OS Lock-In)
              </h4>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                Upload a real AFit CSV (or Excel saved as CSV), Apple Health <code className="font-mono">export.xml</code>, or Health Connect JSON file. Duplicate dates are skipped automatically, and multi-profile household files pause for ownership confirmation.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Blank CSV Template</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isSyncing}
                className="flex items-center gap-1.5 rounded-xl bg-[#086938] hover:bg-[#064e29] px-3.5 py-1.5 text-xs font-black text-white cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Choose Export File</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sub-panel: Permission Management & Honest Platform Capability Matrix */}
      {activeSubPanel === 'permissions' && connection && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-black text-slate-900 dark:text-white">
                Read-Only Permissions & Metric Availability ({platformLabel(connection.platform)})
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Unsupported or unexported metrics are transparently disclosed and are never fabricated.
              </p>
            </div>
            <button
              type="button"
              onClick={refreshPermissions}
              disabled={isSyncing}
              className="rounded-xl border border-[#15803D] bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-bold text-[#086938] dark:text-[#82C326] hover:bg-emerald-50 cursor-pointer"
            >
              Re-authorize Permissions
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {AFIT_METRIC_CATALOG.map(m => {
              const requested = connection.requestedMetrics.includes(m.key);
              const cap = capabilityBaseline.find(c => c.metric === m.key);
              const badgeClass =
                cap?.status === 'synced'
                  ? 'bg-emerald-100 dark:bg-emerald-950 text-[#086938] dark:text-[#82C326]'
                  : cap?.status === 'android_unverified'
                  ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                  : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300';
              const badgeText =
                cap?.status === 'synced'
                  ? 'Supported'
                  : cap?.status === 'android_unverified'
                  ? 'Verify on Android'
                  : cap?.status === 'not_exported_by_afit'
                  ? 'Depends on AFit App'
                  : 'Not in OS Store';

              return (
                <label
                  key={m.key}
                  className="flex items-start justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs cursor-pointer"
                  title={cap?.note}
                >
                  <div className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      checked={requested}
                      onChange={() => toggleLiveMetric(m.key)}
                      className="mt-0.5 accent-[#15803D]"
                    />
                    <div>
                      <p className="font-bold text-slate-800 dark:text-slate-100">{m.shortLabel}</p>
                      <p className="text-[10px] text-slate-400">{m.canonicalUnit}</p>
                    </div>
                  </div>
                  <span className={`rounded-full px-2 py-0.5 text-[9px] font-black shrink-0 ${badgeClass}`}>
                    {badgeText}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* Pending Shared-Household / User-Matching Ownership Confirmation Queue */}
      {pendingReviewRecords.length > 0 && (
        <div className="rounded-2xl border-2 border-amber-300 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/30 p-4 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <div>
              <h4 className="text-xs font-black text-amber-950 dark:text-amber-200">
                Pending Household Ownership Confirmation ({pendingReviewRecords.length})
              </h4>
              <p className="text-[11px] text-amber-800 dark:text-amber-300">
                To protect privacy on shared family scales, Wellness_OS never silently assigns ambiguous readings. Confirm only measurements that belong to <strong>{identity.fullName}</strong>.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            {pendingReviewRecords.map(rec => (
              <div
                key={rec.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-white dark:bg-slate-900 p-3 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-slate-900 dark:text-white">
                      {formatDateTime(rec.measuredAt)}
                    </span>
                    {rec.sourceProfileLabel && (
                      <span className="rounded bg-amber-100 dark:bg-amber-950 px-2 py-0.5 text-[10px] font-black text-amber-800 dark:text-amber-300">
                        Export Profile: {rec.sourceProfileLabel}
                      </span>
                    )}
                    <span className="font-bold text-[#086938] dark:text-[#82C326]">
                      {rec.weightKg !== undefined ? `${rec.weightKg} kg` : ''}
                      {rec.bodyFatPct !== undefined ? ` • ${rec.bodyFatPct}% BF` : ''}
                      {rec.muscleMassKg !== undefined ? ` • ${rec.muscleMassKg} kg Muscle` : ''}
                    </span>
                  </div>
                  {rec.ambiguityReason && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-300">{rec.ambiguityReason}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => confirmPendingRecord(rec.id)}
                    className="rounded-lg bg-[#086938] hover:bg-[#064e29] px-3 py-1.5 text-[11px] font-black text-white cursor-pointer"
                  >
                    Confirm (Mine)
                  </button>
                  <button
                    onClick={() => rejectPendingRecord(rec.id)}
                    className="rounded-lg border border-rose-300 dark:border-rose-800 px-3 py-1.5 text-[11px] font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                  >
                    Not Mine
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Latest Confirmed AFit Reading Snapshot + Progress Chart + Historical Table */}
      {confirmedRecords.length > 0 && latestRecord && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Activity className="h-4 w-4 text-[#086938] dark:text-[#82C326]" />
              <span>Latest Confirmed AFit Scale Reading</span>
            </h4>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 font-bold text-slate-700 dark:text-slate-300">
                {latestRecord.measurementMethod}
              </span>
              <span className="font-mono">Measured: {formatDateTime(latestRecord.measuredAt)}</span>
              <span>• Source: {latestRecord.sourceAppName}</span>
            </div>
          </div>

          {/* Only render metrics actually present on the latest reading — zero invented values */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {AFIT_METRIC_CATALOG.filter(m => latestRecord[m.key] !== undefined).map(m => (
              <div
                key={m.key}
                className="rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-3"
              >
                <span className="text-[10px] font-bold uppercase text-slate-400">{m.shortLabel}</span>
                <p className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                  {latestRecord[m.key]} <span className="text-xs font-semibold text-slate-500">{m.canonicalUnit}</span>
                </p>
                {latestRecord.rawUnitAudit[m.key] &&
                  latestRecord.rawUnitAudit[m.key] !== m.canonicalUnit && (
                    <p className="text-[10px] text-slate-400">
                      Original unit: {latestRecord.rawUnitAudit[m.key]}
                    </p>
                  )}
              </div>
            ))}
          </div>

          {/* Trend Chart */}
          {renderTrendChart()}

          {/* Confirmed History Table */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] font-bold uppercase text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 pl-4 pr-2">Measured Date &amp; Time</th>
                  <th className="px-2 py-2.5">Weight</th>
                  <th className="px-2 py-2.5">Body Fat</th>
                  <th className="px-2 py-2.5">Muscle / Lean</th>
                  <th className="px-2 py-2.5">Water / Bone / Visceral / BMR</th>
                  <th className="py-2.5 pl-2 pr-4">Source &amp; Method</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {confirmedRecords.slice(0, 10).map(rec => (
                  <tr key={rec.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 pl-4 pr-2 font-mono font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                      {formatDateTime(rec.measuredAt)}
                    </td>
                    <td className="px-2 py-2.5 font-mono font-bold text-slate-900 dark:text-white">
                      {rec.weightKg !== undefined ? `${rec.weightKg} kg` : '—'}
                      {rec.bmi !== undefined && (
                        <span className="block text-[10px] text-slate-400 font-normal">BMI {rec.bmi}</span>
                      )}
                    </td>
                    <td className="px-2 py-2.5 font-mono text-amber-700 dark:text-amber-400 font-bold">
                      {rec.bodyFatPct !== undefined ? `${rec.bodyFatPct}%` : '—'}
                    </td>
                    <td className="px-2 py-2.5 font-mono text-[#086938] dark:text-[#82C326] font-bold">
                      {rec.muscleMassKg !== undefined
                        ? `${rec.muscleMassKg} kg`
                        : rec.skeletalMuscleMassKg !== undefined
                        ? `${rec.skeletalMuscleMassKg} kg (SMM)`
                        : rec.leanBodyMassKg !== undefined
                        ? `${rec.leanBodyMassKg} kg (Lean)`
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
                        .join(' • ') || 'Not exported by platform'}
                    </td>
                    <td className="py-2.5 pl-2 pr-4 text-[11px] text-slate-500 dark:text-slate-400">
                      <p className="font-semibold text-slate-700 dark:text-slate-200">{rec.sourceAppName}</p>
                      <p className="text-[10px]">{rec.measurementMethod}</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Sub-panel: Synchronization Audit History */}
      {activeSubPanel === 'history' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-700 overflow-x-auto">
          <div className="bg-slate-50 dark:bg-slate-800/60 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h4 className="text-xs font-black text-slate-800 dark:text-white">
              AFit Synchronization Audit History
            </h4>
            <span className="text-[11px] text-slate-500">{syncLogs.length} events</span>
          </div>
          {syncLogs.length === 0 ? (
            <p className="p-4 text-center text-xs text-slate-400">No synchronization events logged yet.</p>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/70 dark:bg-slate-800/40 text-[10px] uppercase font-bold text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2 pl-4 pr-2">Timestamp</th>
                  <th className="px-2 py-2">Trigger &amp; Platform</th>
                  <th className="px-2 py-2">Status</th>
                  <th className="px-2 py-2">Imported / Pending / Dupes</th>
                  <th className="py-2 pl-2 pr-4">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {syncLogs.slice(0, 15).map(log => (
                  <tr key={log.id}>
                    <td className="py-2 pl-4 pr-2 font-mono whitespace-nowrap text-slate-700 dark:text-slate-200">
                      {formatDateTime(log.completedAt)}
                    </td>
                    <td className="px-2 py-2 text-slate-600 dark:text-slate-300">
                      <span className="font-bold capitalize">{log.syncType.replace('_', ' ')}</span>
                      <span className="block text-[10px] text-slate-400">{platformLabel(log.platform)}</span>
                    </td>
                    <td className="px-2 py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${
                          log.status === 'success'
                            ? 'bg-emerald-100 text-[#086938]'
                            : log.status === 'partial'
                            ? 'bg-blue-100 text-blue-700'
                            : log.status === 'permission_revoked'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-700'
                        }`}
                      >
                        {log.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-2 py-2 font-mono text-slate-700 dark:text-slate-200">
                      {log.recordsImported} / {log.recordsPendingReview} / {log.duplicatesSkipped}
                    </td>
                    <td className="py-2 pl-2 pr-4 text-[11px] text-slate-500 dark:text-slate-400 max-w-xs">
                      {log.errorMessage || log.notes || `Metrics synced: ${log.metricsSynced.join(', ') || 'None'}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Persistent BIA Clinical Estimate Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3.5 text-[11px] text-slate-600 dark:text-slate-400">
        <Info className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="text-slate-700 dark:text-slate-200">BIA Estimate Notice:</strong>{' '}
          {AFIT_BIA_DISCLAIMER}
        </p>
      </div>
    </div>
  );
};
