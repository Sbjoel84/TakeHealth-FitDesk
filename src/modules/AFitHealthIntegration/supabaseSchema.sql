-- =============================================================================
-- Wellness_OS — Additive AFit Health Integration Schema (PostgreSQL / Supabase)
-- Strictly additive: does not alter, drop, or rename any existing tables.
-- =============================================================================

CREATE TABLE IF NOT EXISTS afit_device_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  member_id TEXT NOT NULL,
  member_number TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('ios_healthkit', 'android_health_connect', 'file_export')),
  status TEXT NOT NULL CHECK (status IN ('disconnected', 'connected', 'permission_revoked', 'error')),
  requested_metrics TEXT[] NOT NULL DEFAULT '{}',
  granted_metrics TEXT[] NOT NULL DEFAULT '{}',
  denied_metrics TEXT[] NOT NULL DEFAULT '{}',
  auto_sync_on_open BOOLEAN NOT NULL DEFAULT TRUE,
  background_sync_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  shared_household_mode BOOLEAN NOT NULL DEFAULT FALSE,
  android_compatibility_status TEXT NOT NULL DEFAULT 'unverified'
    CHECK (android_compatibility_status IN ('unverified', 'verified_supported', 'verified_partial', 'incompatible')),
  connected_at TIMESTAMPTZ,
  disconnected_at TIMESTAMPTZ,
  last_sync_at TIMESTAMPTZ,
  last_sync_cursor TIMESTAMPTZ,
  last_sync_status TEXT CHECK (last_sync_status IN ('success', 'partial', 'failed', 'permission_revoked')),
  last_error_code TEXT,
  last_error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (member_id, platform)
);

CREATE TABLE IF NOT EXISTS afit_body_composition_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id TEXT NOT NULL,
  member_id TEXT NOT NULL,
  member_number TEXT NOT NULL,
  source_platform TEXT NOT NULL CHECK (source_platform IN ('ios_healthkit', 'android_health_connect', 'file_export')),
  source_app_name TEXT NOT NULL DEFAULT 'AFit Health',
  source_app_identifier TEXT,
  source_device_model TEXT,
  source_profile_label TEXT,
  measurement_method TEXT NOT NULL DEFAULT 'BIA Estimate'
    CHECK (measurement_method IN ('BIA Estimate', 'Scale Weight Only', 'Unknown')),
  external_record_ids JSONB NOT NULL DEFAULT '{}'::jsonb,
  dedup_key TEXT NOT NULL,

  -- Household / shared scale ownership verification
  ownership_status TEXT NOT NULL DEFAULT 'confirmed'
    CHECK (ownership_status IN ('confirmed', 'pending_review', 'rejected')),
  ambiguity_reason TEXT,
  confirmed_by_user_id TEXT,
  confirmed_at TIMESTAMPTZ,

  -- Original measurement timestamp preserved separately from import time
  measured_at TIMESTAMPTZ NOT NULL,
  measured_timezone_offset TEXT,
  imported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sync_log_id UUID,

  -- Normalized canonical metrics (NULL = unavailable/not exported; never fabricated)
  weight_kg NUMERIC(6,2),
  bmi NUMERIC(5,2),
  body_fat_pct NUMERIC(5,2),
  fat_mass_kg NUMERIC(6,2),
  lean_body_mass_kg NUMERIC(6,2),
  muscle_mass_kg NUMERIC(6,2),
  skeletal_muscle_mass_kg NUMERIC(6,2),
  skeletal_muscle_pct NUMERIC(5,2),
  body_water_pct NUMERIC(5,2),
  body_water_kg NUMERIC(6,2),
  bone_mass_kg NUMERIC(5,2),
  visceral_fat_level NUMERIC(5,2),
  basal_metabolic_rate_kcal NUMERIC(7,2),
  additional_metrics JSONB NOT NULL DEFAULT '{}'::jsonb,

  available_metrics TEXT[] NOT NULL DEFAULT '{}',
  unavailable_metrics JSONB NOT NULL DEFAULT '[]'::jsonb,
  raw_unit_audit JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  UNIQUE (member_id, source_platform, dedup_key)
);

CREATE INDEX IF NOT EXISTS idx_afit_records_member_measured
  ON afit_body_composition_records (member_id, measured_at DESC);

CREATE TABLE IF NOT EXISTS afit_sync_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id UUID REFERENCES afit_device_connections(id) ON DELETE SET NULL,
  user_id TEXT NOT NULL,
  member_id TEXT NOT NULL,
  member_number TEXT NOT NULL,
  platform TEXT NOT NULL CHECK (platform IN ('ios_healthkit', 'android_health_connect', 'file_export')),
  sync_type TEXT NOT NULL CHECK (sync_type IN ('initial_historical', 'automatic', 'background', 'manual', 'file_import')),
  window_start TIMESTAMPTZ NOT NULL,
  window_end TIMESTAMPTZ NOT NULL,
  started_at TIMESTAMPTZ NOT NULL,
  completed_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('success', 'partial', 'failed', 'permission_revoked')),
  records_fetched INTEGER NOT NULL DEFAULT 0,
  records_imported INTEGER NOT NULL DEFAULT 0,
  records_pending_review INTEGER NOT NULL DEFAULT 0,
  duplicates_skipped INTEGER NOT NULL DEFAULT 0,
  invalid_samples_skipped INTEGER NOT NULL DEFAULT 0,
  metrics_synced TEXT[] NOT NULL DEFAULT '{}',
  unavailable_metrics JSONB NOT NULL DEFAULT '[]'::jsonb,
  retry_count INTEGER NOT NULL DEFAULT 0,
  error_code TEXT,
  error_message TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Additive Row Level Security Policies
ALTER TABLE afit_device_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE afit_body_composition_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE afit_sync_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "afit_connections_owner_all" ON afit_device_connections
  FOR ALL USING (auth.uid()::text = user_id);

CREATE POLICY "afit_records_owner_all" ON afit_body_composition_records
  FOR ALL USING (auth.uid()::text = user_id);

CREATE POLICY "afit_logs_owner_all" ON afit_sync_logs
  FOR ALL USING (auth.uid()::text = user_id);

CREATE POLICY "afit_records_staff_read" ON afit_body_composition_records
  FOR SELECT USING (
    (auth.jwt() ->> 'role') IN ('super_admin', 'org_admin', 'gym_admin', 'trainer')
  );

CREATE POLICY "afit_logs_admin_read" ON afit_sync_logs
  FOR SELECT USING (
    (auth.jwt() ->> 'role') IN ('super_admin', 'org_admin', 'gym_admin')
  );
