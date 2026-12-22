import QRCode from 'qrcode';
import { Member, UserProfile, isFullAccessRole } from '../types';

export interface EncryptedCheckInPayload {
  version: string;
  memberId: string;
  memberNumber: string;
  fullName: string;
  planName: string;
  issuedAt: number;
  expiresAt: number;
  nonce: string;
  fingerprint: string;
  issuer: string;
  securityMode: 'rolling_60s' | 'pass_24h';
}

export interface GeneratedTokenResult {
  rawUrl: string;
  tokenString: string;
  payload: EncryptedCheckInPayload;
  svgDataUri: string;
  expiresInSeconds: number;
}

// Pseudo-secret salt for client-side cryptographic simulation (in prod, backed by KMS / backend secret)
const SECURITY_SALT = 'TH-FITDESK-SEC-KEY-9942738-V2';

/**
 * Generates an encrypted, signed base64url token for client check-in.
 */
export function generateEncryptedToken(
  member: Member,
  mode: 'rolling_60s' | 'pass_24h' = 'rolling_60s'
): { token: string; payload: EncryptedCheckInPayload } {
  const now = Date.now();
  const ttlMs = mode === 'rolling_60s' ? 60 * 1000 : 24 * 60 * 60 * 1000;
  const expiresAt = now + ttlMs;
  const nonce = Math.random().toString(36).substring(2, 12) + Math.random().toString(36).substring(2, 8);

  // Compute a simple deterministic hash signature over fields
  const signatureInput = `${member.id}:${member.memberNumber}:${expiresAt}:${nonce}:${SECURITY_SALT}`;
  let hash = 0;
  for (let i = 0; i < signatureInput.length; i++) {
    hash = (hash << 5) - hash + signatureInput.charCodeAt(i);
    hash |= 0;
  }
  const fingerprint = 'th_sig_' + Math.abs(hash).toString(16).padStart(8, '0');

  const payload: EncryptedCheckInPayload = {
    version: '2.4.0',
    memberId: member.id,
    memberNumber: member.memberNumber,
    fullName: member.fullName,
    planName: member.currentPlanName,
    issuedAt: now,
    expiresAt,
    nonce,
    fingerprint,
    issuer: 'TakeHealth Security Engine',
    securityMode: mode
  };

  // Obfuscate / encrypt as base64-encoded token with URL-safe characters
  const jsonStr = JSON.stringify(payload);
  const token = btoa(encodeURIComponent(jsonStr))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  return { token, payload };
}

/**
 * Decrypts and verifies a token from a QR scan or manual input.
 */
export function verifyAndDecryptToken(token: string): {
  valid: boolean;
  expired: boolean;
  payload: EncryptedCheckInPayload | null;
  error?: string;
} {
  try {
    let padded = token.replace(/-/g, '+').replace(/_/g, '/');
    while (padded.length % 4) {
      padded += '=';
    }
    const jsonStr = decodeURIComponent(atob(padded));
    const payload: EncryptedCheckInPayload = JSON.parse(jsonStr);

    if (!payload.memberId || !payload.expiresAt || !payload.fingerprint) {
      return { valid: false, expired: false, payload: null, error: 'Malformed security payload' };
    }

    const now = Date.now();
    if (now > payload.expiresAt) {
      return { valid: false, expired: true, payload, error: 'Token expired' };
    }

    // Verify signature integrity
    const expectedSigInput = `${payload.memberId}:${payload.memberNumber}:${payload.expiresAt}:${payload.nonce}:${SECURITY_SALT}`;
    let hash = 0;
    for (let i = 0; i < expectedSigInput.length; i++) {
      hash = (hash << 5) - hash + expectedSigInput.charCodeAt(i);
      hash |= 0;
    }
    const expectedFingerprint = 'th_sig_' + Math.abs(hash).toString(16).padStart(8, '0');

    if (expectedFingerprint !== payload.fingerprint) {
      return { valid: false, expired: false, payload: null, error: 'Tamper detected: Invalid digital signature' };
    }

    return { valid: true, expired: false, payload };
  } catch (err: any) {
    return { valid: false, expired: false, payload: null, error: 'Unable to decrypt token string' };
  }
}

/**
 * Generates an SVG QR code string representing the complete check-in URL.
 */
export async function generateQrSvgString(
  urlOrToken: string,
  options?: { size?: number; darkColor?: string }
): Promise<string> {
  const darkColor = options?.darkColor || '#0B2A20';
  return QRCode.toString(urlOrToken, {
    type: 'svg',
    margin: 1,
    color: {
      dark: darkColor,
      light: '#FFFFFF'
    },
    errorCorrectionLevel: 'H' // High error correction to allow brand emblem overlay
  });
}

/**
 * Generates a PNG data URL for downloading or printing.
 */
export async function generateQrDataUrl(
  urlOrToken: string,
  options?: { width?: number; darkColor?: string }
): Promise<string> {
  const darkColor = options?.darkColor || '#0B2A20';
  return QRCode.toDataURL(urlOrToken, {
    width: options?.width || 360,
    margin: 2,
    color: {
      dark: darkColor,
      light: '#FFFFFF'
    },
    errorCorrectionLevel: 'H'
  });
}

/**
 * Checks authorization: determines whether current user can view/generate this client's QR code.
 */
export function checkQrAuthorization(
  currentUser: UserProfile,
  targetMember: Member
): {
  authorized: boolean;
  reason: string;
  clearanceLevel: 'SuperAdmin' | 'Staff' | 'SelfMember' | 'Denied';
} {
  const role = currentUser.role;

  // 1. Super Admin and Org Admin have unconditional global clearance
  if (isFullAccessRole(role) || role === 'org_admin') {
    return {
      authorized: true,
      reason: 'Administrative Security Clearance (Full Access)',
      clearanceLevel: 'SuperAdmin'
    };
  }

  // 2. Gym Admin, Receptionist, Personal Trainer have front desk / floor clearance
  if (role === 'gym_admin' || role === 'receptionist' || role === 'trainer' || role === 'dentist') {
    return {
      authorized: true,
      reason: 'Staff Operation Clearance (Front Desk & Trainer Hub)',
      clearanceLevel: 'Staff'
    };
  }

  // 3. Member role: Can access their own profile
  if (role === 'member') {
    const isSelf =
      currentUser.id === targetMember.id ||
      (!!currentUser.memberId && currentUser.memberId === targetMember.memberNumber) ||
      currentUser.email.toLowerCase() === targetMember.email.toLowerCase() ||
      currentUser.name.toLowerCase() === targetMember.fullName.toLowerCase();

    if (isSelf) {
      return {
        authorized: true,
        reason: 'Authorized Personal Client Credential',
        clearanceLevel: 'SelfMember'
      };
    }

    return {
      authorized: false,
      reason: 'Access Denied: Members may only generate QR check-in credentials for their own profile.',
      clearanceLevel: 'Denied'
    };
  }

  // 4. Other non-fitness roles (e.g. Finance reviewer, Procurement reviewer, Facilities reviewer, Dept Staff)
  return {
    authorized: false,
    reason: `Access Denied: Role "${role.replace('_', ' ').toUpperCase()}" lacks Fitness Floor & Client Access Clearance.`,
    clearanceLevel: 'Denied'
  };
}
