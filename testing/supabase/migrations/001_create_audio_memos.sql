-- =============================================================================
-- HumSync Phase 1.1: Database & Storage Infrastructure
-- =============================================================================
-- Run this in: Supabase Dashboard → SQL Editor → New Query
-- Purpose: Creates the core audio_memos table for the POC vertical slice
-- =============================================================================

-- 1. Create the audio_memos table
-- --------------------------------
-- Stores metadata for each hummed voice memo uploaded from mobile.
-- RLS is DISABLED for the POC phase. Will be enabled in Phase 4
-- when auth & device pairing are implemented.

CREATE TABLE IF NOT EXISTS public.audio_memos (
    id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id     UUID,                                       -- will reference auth.users in Phase 4
    storage_path TEXT NOT NULL,                              -- path inside the 'memos' storage bucket
    filename    TEXT,                                        -- original filename (e.g., 'hum_20260726_071300.wav')
    duration    REAL,                                        -- duration in seconds
    sample_rate INTEGER DEFAULT 44100,                       -- capture sample rate (Hz)
    channels    INTEGER DEFAULT 1,                           -- mono = 1
    bit_depth   INTEGER DEFAULT 16,                          -- 16-bit PCM
    scale       TEXT,                                        -- musical scale context (e.g., 'C_MINOR', 'G_MAJOR')
    status      TEXT DEFAULT 'uploaded'                       -- 'uploaded' | 'processing' | 'processed' | 'error'
        CHECK (status IN ('uploaded', 'processing', 'processed', 'error')),
    created_at  TIMESTAMPTZ DEFAULT now() NOT NULL,
    updated_at  TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Index for fast lookups by user (needed once auth is wired in Phase 4)
CREATE INDEX IF NOT EXISTS idx_audio_memos_user_id ON public.audio_memos (user_id);

-- Index for ordering by creation time (most recent first)
CREATE INDEX IF NOT EXISTS idx_audio_memos_created_at ON public.audio_memos (created_at DESC);

-- Auto-update the updated_at timestamp on row modification
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_updated_at
    BEFORE UPDATE ON public.audio_memos
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_updated_at();

-- 2. Enable Realtime on audio_memos
-- -----------------------------------
-- The JUCE VST plugin subscribes to INSERT events on this table
-- via Supabase Realtime WebSocket to know when a new hum arrives.

ALTER PUBLICATION supabase_realtime ADD TABLE public.audio_memos;

-- 3. RLS Configuration (POC Phase - Permissive)
-- ------------------------------------------------
-- RLS is enabled but with a permissive policy for the POC.
-- Phase 4 will replace this with strict user_id-based isolation.

ALTER TABLE public.audio_memos ENABLE ROW LEVEL SECURITY;

-- Allow all operations for now (POC only - will be locked down in Phase 4)
CREATE POLICY "poc_allow_all_select"
    ON public.audio_memos FOR SELECT
    USING (true);

CREATE POLICY "poc_allow_all_insert"
    ON public.audio_memos FOR INSERT
    WITH CHECK (true);

CREATE POLICY "poc_allow_all_update"
    ON public.audio_memos FOR UPDATE
    USING (true);

CREATE POLICY "poc_allow_all_delete"
    ON public.audio_memos FOR DELETE
    USING (true);

-- =============================================================================
-- VERIFICATION QUERIES (run these after the migration to confirm it worked)
-- =============================================================================
-- 
-- Test INSERT:
--   INSERT INTO public.audio_memos (storage_path, filename, duration, scale)
--   VALUES ('test/hum_test.wav', 'hum_test.wav', 5.2, 'C_MAJOR');
--
-- Test SELECT:
--   SELECT * FROM public.audio_memos;
--
-- Cleanup test data:
--   DELETE FROM public.audio_memos WHERE filename = 'hum_test.wav';
-- =============================================================================
