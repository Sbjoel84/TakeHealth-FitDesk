import { AFIT_STORAGE_KEY } from './config';
import {
  AFitBodyCompositionRecord,
  AFitDeviceConnection,
  AFitSyncLogEntry
} from './types';

export interface AFitPersistedState {
  version: 1;
  connections: AFitDeviceConnection[];
  records: AFitBodyCompositionRecord[];
  syncLogs: AFitSyncLogEntry[];
}

export interface AFitStorageRepository {
  getConnection(memberId: string): AFitDeviceConnection | null;
  saveConnection(connection: AFitDeviceConnection): void;
  getRecordsForMember(memberId: string): AFitBodyCompositionRecord[];
  saveRecords(newRecords: AFitBodyCompositionRecord[]): void;
  updateRecord(recordId: string, updater: (rec: AFitBodyCompositionRecord) => AFitBodyCompositionRecord): AFitBodyCompositionRecord | null;
  getSyncLogsForMember(memberId: string): AFitSyncLogEntry[];
  appendSyncLog(entry: AFitSyncLogEntry): void;
  clearMemberSyncData(memberId: string, keepConfirmedRecords?: boolean): void;
}

const EMPTY_STATE: AFitPersistedState = {
  version: 1,
  connections: [],
  records: [],
  syncLogs: []
};

function readState(): AFitPersistedState {
  try {
    const raw = localStorage.getItem(AFIT_STORAGE_KEY);
    if (!raw) return { ...EMPTY_STATE, connections: [], records: [], syncLogs: [] };
    const parsed = JSON.parse(raw) as Partial<AFitPersistedState>;
    return {
      version: 1,
      connections: Array.isArray(parsed.connections) ? parsed.connections : [],
      records: Array.isArray(parsed.records) ? parsed.records : [],
      syncLogs: Array.isArray(parsed.syncLogs) ? parsed.syncLogs : []
    };
  } catch {
    return { ...EMPTY_STATE, connections: [], records: [], syncLogs: [] };
  }
}

function writeState(state: AFitPersistedState): void {
  try {
    localStorage.setItem(AFIT_STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('[AFitHealthIntegration] Failed to persist isolated AFit state:', err);
  }
}

/**
 * Isolated additive repository using its own localStorage namespace.
 * Never mutates or touches Wellness_OS's `takehealth_fitdesk_live_v1` key.
 * Designed so a CloudAFitStorageRepository (Firestore / Supabase) can drop in seamlessly.
 */
export class LocalAFitStorageRepository implements AFitStorageRepository {
  getConnection(memberId: string): AFitDeviceConnection | null {
    const state = readState();
    return state.connections.find(c => c.memberId === memberId) || null;
  }

  saveConnection(connection: AFitDeviceConnection): void {
    const state = readState();
    const idx = state.connections.findIndex(c => c.memberId === connection.memberId);
    if (idx >= 0) {
      state.connections[idx] = connection;
    } else {
      state.connections.unshift(connection);
    }
    writeState(state);
  }

  getRecordsForMember(memberId: string): AFitBodyCompositionRecord[] {
    const state = readState();
    return state.records
      .filter(r => r.memberId === memberId)
      .sort((a, b) => b.measuredAt.localeCompare(a.measuredAt));
  }

  saveRecords(newRecords: AFitBodyCompositionRecord[]): void {
    if (newRecords.length === 0) return;
    const state = readState();
    state.records = [...newRecords, ...state.records].sort((a, b) =>
      b.measuredAt.localeCompare(a.measuredAt)
    );
    writeState(state);
  }

  updateRecord(
    recordId: string,
    updater: (rec: AFitBodyCompositionRecord) => AFitBodyCompositionRecord
  ): AFitBodyCompositionRecord | null {
    const state = readState();
    const idx = state.records.findIndex(r => r.id === recordId);
    if (idx < 0) return null;
    const updated = updater(state.records[idx]);
    state.records[idx] = updated;
    writeState(state);
    return updated;
  }

  getSyncLogsForMember(memberId: string): AFitSyncLogEntry[] {
    const state = readState();
    return state.syncLogs
      .filter(l => l.memberId === memberId)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  }

  appendSyncLog(entry: AFitSyncLogEntry): void {
    const state = readState();
    state.syncLogs = [entry, ...state.syncLogs].slice(0, 200);
    writeState(state);
  }

  clearMemberSyncData(memberId: string, keepConfirmedRecords = true): void {
    const state = readState();
    state.connections = state.connections.filter(c => c.memberId !== memberId);
    if (!keepConfirmedRecords) {
      state.records = state.records.filter(r => r.memberId !== memberId);
    } else {
      state.records = state.records.filter(
        r => r.memberId !== memberId || r.ownershipStatus === 'confirmed'
      );
    }
    writeState(state);
  }
}

export const defaultAFitRepository = new LocalAFitStorageRepository();
