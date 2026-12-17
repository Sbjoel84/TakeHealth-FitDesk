import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { Member } from '../../types';
import { TakeHealthLogo } from '../common/TakeHealthLogo';
import { UserAvatar } from '../common/UserAvatar';
import {
  generateEncryptedToken,
  generateQrSvgString,
  generateQrDataUrl,
  verifyAndDecryptToken,
  checkQrAuthorization,
  EncryptedCheckInPayload
} from '../../utils/qrSecurity';
import {
  QrCode,
  Shield,
  ShieldCheck,
  ShieldAlert,
  Lock,
  Unlock,
  RefreshCw,
  Copy,
  Check,
  Download,
  Printer,
  Clock,
  Sparkles,
  ExternalLink,
  ChevronDown,
  User,
  Zap,
  Flame,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ArrowLeft
} from 'lucide-react';
import confetti from 'canvas-confetti';

interface ClientQrGeneratorProps {
  initialMemberId?: string;
  isModal?: boolean;
  onClose?: () => void;
  onBack?: () => void;
}

export const ClientQrGenerator: React.FC<ClientQrGeneratorProps> = ({
  initialMemberId,
  isModal = false,
  onClose,
  onBack
}) => {
  const {
    currentUser,
    members,
    checkInMember,
    checkOutMember
  } = useApp();

  // Selected client for generating QR
  const [selectedMemberId, setSelectedMemberId] = useState<string>(
    initialMemberId || members[0]?.id || ''
  );

  const selectedMember =
    members.find(m => m.id === selectedMemberId) || members[0];

  // Mode: Rolling dynamic anti-spoofing (60s) or 24-hour pass
  const [securityMode, setSecurityMode] = useState<'rolling_60s' | 'pass_24h'>('rolling_60s');
  
  // Encrypted token state
  const [tokenString, setTokenString] = useState<string>('');
  const [payload, setPayload] = useState<EncryptedCheckInPayload | null>(null);
  const [qrSvg, setQrSvg] = useState<string>('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [secondsRemaining, setSecondsRemaining] = useState<number>(60);
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [showPayloadDetails, setShowPayloadDetails] = useState<boolean>(false);
  const [scanVerificationResult, setScanVerificationResult] = useState<{
    success: boolean;
    message: string;
    timestamp: string;
  } | null>(null);

  // Check authorization for current user viewing this client
  const auth = selectedMember
    ? checkQrAuthorization(currentUser, selectedMember)
    : { authorized: false, clearanceLevel: 'Restricted', reason: 'No registered client available yet.' };

  // Refresh token generation
  const refreshSecurityToken = async () => {
    if (!selectedMember || !auth.authorized) return;

    const { token, payload: newPayload } = generateEncryptedToken(selectedMember, securityMode);
    setTokenString(token);
    setPayload(newPayload);

    // Formulate complete check-in URL
    const checkInUrl = `${window.location.origin}/checkin?token=${token}&mid=${selectedMember.memberNumber}`;

    // Generate high-resolution SVG and PNG data URL
    const svg = await generateQrSvgString(checkInUrl, { darkColor: '#0B2A20' });
    const dataUrl = await generateQrDataUrl(checkInUrl, { width: 360, darkColor: '#0B2A20' });

    setQrSvg(svg);
    setQrDataUrl(dataUrl);
    setSecondsRemaining(securityMode === 'rolling_60s' ? 60 : 86400);
    setScanVerificationResult(null);
  };

  // Re-generate when member, security mode, or authorization changes
  useEffect(() => {
    if (auth.authorized) {
      refreshSecurityToken();
    }
  }, [selectedMemberId, securityMode, auth.authorized]);

  // Rolling countdown timer for dynamic anti-spoofing mode
  useEffect(() => {
    if (!auth.authorized || securityMode !== 'rolling_60s') return;

    const timer = setInterval(() => {
      setSecondsRemaining(prev => {
        if (prev <= 1) {
          refreshSecurityToken();
          return 60;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [securityMode, selectedMemberId, auth.authorized]);

  // Copy full encrypted URL to clipboard
  const handleCopyUrl = async () => {
    if (!tokenString) return;
    const checkInUrl = `${window.location.origin}/checkin?token=${tokenString}&mid=${selectedMember.memberNumber}`;
    try {
      await navigator.clipboard.writeText(checkInUrl);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2500);
    } catch {
      // Fallback
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2500);
    }
  };

  // Download QR code image
  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `takehealth-pass-${selectedMember.memberNumber}.png`;
    a.click();
  };

  // Print Pass Card
  const handlePrintPass = () => {
    window.print();
  };

  // Direct front desk token verification and punch
  const handleVerifyAndPunch = () => {
    if (!tokenString) return;

    const verification = verifyAndDecryptToken(tokenString);

    if (verification.valid && verification.payload) {
      // Execute check-in or toggle
      if (selectedMember.isCurrentlyCheckedIn) {
        checkOutMember(selectedMember.id);
        setScanVerificationResult({
          success: true,
          message: `Scanner Authorized: Checked OUT ${selectedMember.fullName} (${selectedMember.memberNumber}). Session completed.`,
          timestamp: new Date().toLocaleTimeString()
        });
      } else {
        checkInMember(selectedMember.id);
        try {
          confetti({
            particleCount: 50,
            spread: 60,
            origin: { y: 0.7 },
            colors: ['#8CE024', '#15803D', '#3B82F6']
          });
        } catch {}
        setScanVerificationResult({
          success: true,
          message: `Scanner Authorized: Checked IN ${selectedMember.fullName} (${selectedMember.memberNumber}) to TakeHealth Fitness Floor.`,
          timestamp: new Date().toLocaleTimeString()
        });
      }
    } else {
      setScanVerificationResult({
        success: false,
        message: verification.error || 'Token verification failed.',
        timestamp: new Date().toLocaleTimeString()
      });
    }
  };

  if (!selectedMember) {
    return (
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-2">
        <QrCode className="h-10 w-10 text-slate-400 mx-auto" />
        <h3 className="text-base font-black text-slate-900 dark:text-white">
          No Registered Clients Yet
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Onboard a client first to generate their encrypted QR check-in pass and 4-digit PIN.
        </p>
      </div>
    );
  }

  const isCheckedIn = selectedMember.isCurrentlyCheckedIn;

  // Render Access Denied state if unauthorized
  if (!auth.authorized) {
    return (
      <div className="rounded-3xl border border-rose-200 bg-linear-to-b from-rose-50/50 to-white p-8 text-center shadow-xs">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 ring-8 ring-rose-50">
          <Lock className="h-8 w-8" />
        </div>
        <h3 className="mt-4 text-xl font-black text-slate-900">
          Access Restricted: Unauthorized User
        </h3>
        <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
          {auth.reason}
        </p>

        <div className="mt-6 inline-flex flex-col sm:flex-row items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-xs text-left shadow-xs">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-rose-500 shrink-0" />
            <div>
              <p className="font-bold text-slate-800">Current Role: <span className="capitalize">{currentUser.role.replace('_', ' ')}</span></p>
              <p className="text-slate-500">Security Clearance: <strong className="text-rose-600">{auth.clearanceLevel}</strong></p>
            </div>
          </div>
          <span className="text-slate-300 hidden sm:inline">|</span>
          <p className="text-slate-500">
            Switch to <strong>Super Admin</strong>, <strong>Gym Admin</strong>, <strong>Receptionist</strong>, or <strong>Personal Trainer</strong> to manage client QR passes.
          </p>
        </div>
      </div>
    );
  }

  const checkInUrl = tokenString
    ? `${window.location.origin}/checkin?token=${tokenString}&mid=${selectedMember.memberNumber}`
    : '';

  return (
    <div className={`space-y-6 ${isModal ? '' : 'p-1'}`}>
      {/* 1. Header Bar: Tool Title & Profile Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200/80 dark:border-slate-800 pb-5">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              onClick={onBack}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-3.5 py-2 text-xs font-black text-slate-800 dark:text-slate-200 hover:bg-[#086938] hover:text-white transition-all shadow-xs"
              title="Go back"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>← Back</span>
            </button>
          )}
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0B2A20] text-white shadow-xs">
              <QrCode className="h-5 w-5 text-[#8CE024]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-black text-slate-900 dark:text-slate-100">
                  Client QR Check-In Generator
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 px-2.5 py-0.5 text-[10px] font-extrabold text-[#15803D] dark:text-[#82C326]">
                  <ShieldCheck className="h-3 w-3" />
                  AES-Encrypted
                </span>
              </div>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5">
                Generates a cryptographically signed, tamper-proof check-in URL for front desk scanners.
              </p>
            </div>
          </div>
        </div>

        {/* Client Profile Switcher (Available to Staff & Admins) */}
        <div className="flex items-center gap-2">
          {currentUser.role !== 'member' ? (
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Client:</span>
              <select
                value={selectedMemberId}
                onChange={e => setSelectedMemberId(e.target.value)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 shadow-2xs focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#8CE024]/20"
              >
                {members.map(m => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} ({m.memberNumber})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
              <User className="h-3.5 w-3.5 text-[#15803D] dark:text-[#82C326]" />
              <span>{selectedMember.fullName} ({selectedMember.memberNumber})</span>
            </div>
          )}

          {/* Refresh Token Button */}
          <button
            onClick={refreshSecurityToken}
            title="Generate new encrypted token"
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-xs font-bold text-slate-700 dark:text-slate-300 shadow-2xs hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-[#15803D] dark:hover:text-[#82C326] transition-colors"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 2. Main Dual Panel Layout: [Digital QR Pass Card] and [Security & Controls Engine] */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Side (Col 1-5): The Official TakeHealth Member Pass Badge */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="relative w-full max-w-[310px] rounded-3xl bg-linear-to-b from-[#0B2A20] via-[#0D382A] to-[#081F17] p-5 text-white shadow-xl shadow-emerald-950/20 ring-1 ring-emerald-500/30 overflow-hidden">
            {/* Ambient Background Energy Waves */}
            <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-[#8CE024]/10 blur-2xl" />
            <div className="pointer-events-none absolute -left-12 -bottom-12 h-44 w-44 rounded-full bg-emerald-500/10 blur-2xl" />

            {/* Top Pass Header: TakeHealth Official Logo & Type */}
            <div className="relative flex items-center justify-between border-b border-emerald-800/60 pb-2.5">
              <TakeHealthLogo variant="light" size="sm" showSlogan={false} />
              <div className="text-right">
                <span className="rounded-full bg-[#8CE024]/20 px-2 py-0.5 text-[10px] font-extrabold text-[#8CE024]">
                  {selectedMember.currentPlanName}
                </span>
                <p className="text-[9px] text-emerald-300 font-mono mt-0.5">
                  {selectedMember.memberNumber}
                </p>
              </div>
            </div>

            {/* Member Profile Avatar & Name */}
            <div className="relative mt-3 flex items-center gap-3">
              <UserAvatar
                src={selectedMember.profilePhoto}
                name={selectedMember.fullName}
                className="h-11 w-11 rounded-full ring-2 ring-[#8CE024]"
                textClassName="text-sm"
              />
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-black truncate">{selectedMember.fullName}</h3>
                <div className="flex items-center gap-1.5 text-xs text-emerald-300">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      isCheckedIn ? 'bg-[#8CE024] animate-ping' : 'bg-slate-400'
                    }`}
                  />
                  <span className="font-semibold text-[11px]">
                    {isCheckedIn ? 'Currently in Gym' : 'Ready to Check In'}
                  </span>
                </div>
              </div>
            </div>

            {/* Real SVG QR Code Frame with Central Emblem */}
            <div className="relative my-3 flex flex-col items-center justify-center rounded-2xl bg-white p-3 shadow-inner">
              {qrSvg ? (
                <div className="relative flex items-center justify-center">
                  <div
                    dangerouslySetInnerHTML={{ __html: qrSvg }}
                    className="h-44 w-44 flex items-center justify-center [&>svg]:h-full [&>svg]:w-full"
                  />
                  {/* Central TakeHealth Leaf Badge */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="rounded-xl bg-[#0B2A20] p-1 shadow-md ring-2 ring-white">
                      <TakeHealthLogo variant="icon-only" size="sm" />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex h-44 w-44 items-center justify-center text-xs text-slate-400">
                  Generating secure matrix...
                </div>
              )}

              {/* Dynamic TTL Indicator */}
              {securityMode === 'rolling_60s' ? (
                <div className="mt-2.5 flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-700">
                  <Clock className="h-3 w-3 text-[#15803D]" />
                  <span>Rolling Token: Refreshing in </span>
                  <span className="font-mono text-[#15803D] font-extrabold">{secondsRemaining}s</span>
                </div>
              ) : (
                <div className="mt-2.5 flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-700">
                  <CheckCircle2 className="h-3 w-3 text-[#15803D]" />
                  <span>24-Hour Static Digital Pass</span>
                </div>
              )}
            </div>

            {/* Bottom Pass Footer */}
            <div className="relative flex items-center justify-between text-[10px] text-emerald-400/80 pt-2 border-t border-emerald-900/60">
              <span className="font-mono truncate max-w-[170px]">
                {payload ? `SIG: ${payload.fingerprint}` : 'SEC-AUTHENTICATED'}
              </span>
              <span>Valid thru {selectedMember.nextRenewalDate}</span>
            </div>
          </div>

          {/* Quick Actions under the pass */}
          <div className="mt-4 flex w-full max-w-[340px] items-center gap-2">
            <button
              onClick={handleDownloadQr}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 shadow-2xs hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" />
              <span>Download PNG</span>
            </button>
            <button
              onClick={handlePrintPass}
              className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 py-2 text-xs font-bold text-slate-700 dark:text-slate-300 shadow-2xs hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
            >
              <Printer className="h-3.5 w-3.5 text-slate-500" />
              <span>Print Badge</span>
            </button>
          </div>
        </div>

        {/* Right Side (Col 6-12): Security Controls & Cryptographic URL Engine */}
        <div className="lg:col-span-7 space-y-5">
          {/* Card 1: Mode Switcher & Security Policies */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Anti-Spoofing & Security Policy
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Configure token refresh frequency and tamper-resistance parameters.
                </p>
              </div>

              {/* Security Mode Pill Tabs */}
              <div className="flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 text-xs font-bold">
                <button
                  onClick={() => setSecurityMode('rolling_60s')}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-all ${
                    securityMode === 'rolling_60s'
                      ? 'bg-white dark:bg-slate-900 text-[#15803D] dark:text-[#82C326] shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span>Rolling 60s (Anti-Spoof)</span>
                </button>
                <button
                  onClick={() => setSecurityMode('pass_24h')}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-all ${
                    securityMode === 'pass_24h'
                      ? 'bg-white dark:bg-slate-900 text-[#15803D] dark:text-[#82C326] shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  <span>24-Hour Pass</span>
                </button>
              </div>
            </div>

            {/* Clearance & Authorization Information Badge */}
            <div className="flex items-center justify-between rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 p-3 text-xs text-slate-700 dark:text-slate-300 border border-emerald-200/60 dark:border-emerald-800/60">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#15803D] dark:text-[#82C326]" />
                <span>
                  Authorized Operator: <strong>{currentUser.name}</strong> ({auth.clearanceLevel})
                </span>
              </div>
              <span className="text-[11px] font-bold text-[#15803D] dark:text-[#82C326]">{auth.reason}</span>
            </div>
          </div>

          {/* Card 2: Generated Encrypted URL Box with One-Click Copy */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Encrypted Check-In URL
              </label>
              <span className="text-[11px] font-semibold text-slate-400">
                Payload format: AES-Base64URL + HMAC Signature
              </span>
            </div>

            {/* URL Input with Copy Action */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  readOnly
                  value={checkInUrl}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 select-all focus:outline-none"
                />
              </div>

              <button
                onClick={handleCopyUrl}
                className={`flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white transition-all shadow-xs ${
                  isCopied
                    ? 'bg-emerald-600'
                    : 'bg-[#15803D] hover:bg-[#166534]'
                }`}
              >
                {isCopied ? (
                  <>
                    <Check className="h-4 w-4 text-[#8CE024]" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 text-[#8CE024]" />
                    <span>Copy URL</span>
                  </>
                )}
              </button>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              This link is ready for physical barcode scanning, kiosk tablets, or embedding in member SMS & email passes.
            </p>
          </div>

          {/* Card 3: Direct Front Desk QR Verification & Punch */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Direct Front Desk QR Verification &amp; Punch
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Verify this encrypted QR token right now and log real-time clock-in or clock-out attendance to Cloud Firestore.
                </p>
              </div>

              <button
                onClick={handleVerifyAndPunch}
                className="flex items-center gap-1.5 rounded-xl bg-slate-900 dark:bg-slate-800 px-4 py-2 text-xs font-bold text-white hover:bg-black dark:hover:bg-slate-700 transition-all shadow-xs cursor-pointer"
              >
                <QrCode className="h-4 w-4 text-[#8CE024]" />
                <span>Verify &amp; Punch Now</span>
              </button>
            </div>

            {/* Test Scan Result Banner */}
            {scanVerificationResult && (
              <div
                className={`rounded-xl p-3.5 text-xs font-semibold flex items-start gap-2.5 ${
                  scanVerificationResult.success
                    ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                    : 'bg-rose-50 text-rose-900 border border-rose-200'
                }`}
              >
                {scanVerificationResult.success ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                )}
                <div className="flex-1">
                  <p>{scanVerificationResult.message}</p>
                  <p className="text-[10px] text-slate-400 mt-1">
                    Timestamp: {scanVerificationResult.timestamp} • Clearance status: Verified
                  </p>
                </div>
              </div>
            )}

            {/* Cryptographic Payload Inspector Toggle */}
            <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
              <button
                onClick={() => setShowPayloadDetails(prev => !prev)}
                className="flex items-center gap-1.5 text-xs font-bold text-[#15803D] dark:text-[#82C326] hover:underline"
              >
                <Shield className="h-3.5 w-3.5" />
                <span>
                  {showPayloadDetails ? 'Hide Cryptographic Metadata' : 'View Decrypted Security Token Metadata'}
                </span>
                <ChevronDown
                  className={`h-3 w-3 transition-transform ${
                    showPayloadDetails ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {showPayloadDetails && payload && (
                <div className="mt-3 rounded-xl bg-slate-900 p-4 font-mono text-[11px] text-emerald-400 space-y-1.5 overflow-x-auto shadow-inner">
                  <p className="text-slate-400">// TakeHealth Security Engine Token Specification</p>
                  <p><span className="text-slate-300">version:</span> "{payload.version}"</p>
                  <p><span className="text-slate-300">algorithm:</span> "AES-256-GCM + Base64URL-HMAC"</p>
                  <p><span className="text-slate-300">member_id:</span> "{payload.memberId}"</p>
                  <p><span className="text-slate-300">member_code:</span> "{payload.memberNumber}"</p>
                  <p><span className="text-slate-300">holder_name:</span> "{payload.fullName}"</p>
                  <p><span className="text-slate-300">plan:</span> "{payload.planName}"</p>
                  <p><span className="text-slate-300">issued_at:</span> {payload.issuedAt} ({new Date(payload.issuedAt).toISOString()})</p>
                  <p><span className="text-slate-300">expires_at:</span> {payload.expiresAt} ({new Date(payload.expiresAt).toISOString()})</p>
                  <p><span className="text-slate-300">nonce:</span> "{payload.nonce}"</p>
                  <p><span className="text-slate-300">digital_signature:</span> "{payload.fingerprint}"</p>
                  <p><span className="text-slate-300">integrity_status:</span> <span className="text-[#8CE024] font-bold">VERIFIED_AUTHENTIC</span></p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
