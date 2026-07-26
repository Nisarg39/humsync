-- =============================================================================
-- HumSync Phase 1.1: Storage Bucket Configuration
-- =============================================================================
-- Run this in: Supabase Dashboard → SQL Editor → New Query
-- Purpose: Creates the 'memos' storage bucket and sets permissive policies
--          for the POC phase. Phase 4 will lock these down with user-based RLS.
-- =============================================================================

-- 1. Create the private storage bucket
-- --------------------------------------
-- 'memos' bucket stores raw .wav files uploaded from the mobile app.
-- Private = not publicly accessible via URL (requires auth token or service key).

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'memos',
    'memos',
    false,                                          -- private bucket
    52428800,                                       -- 50 MB max file size (generous for uncompressed WAV)
    ARRAY['audio/wav', 'audio/x-wav', 'audio/wave', 'audio/mpeg', 'audio/mp4']
)
ON CONFLICT (id) DO NOTHING;

-- 2. Storage Policies (POC Phase - Permissive)
-- -----------------------------------------------
-- These allow any authenticated user to upload, read, update, and delete
-- files in the 'memos' bucket. Phase 4 will add user_id path-based isolation.

-- Allow authenticated users to upload files
CREATE POLICY "poc_allow_upload"
    ON storage.objects FOR INSERT
    WITH CHECK (
        bucket_id = 'memos'
    );

-- Allow authenticated users to read/download files
CREATE POLICY "poc_allow_read"
    ON storage.objects FOR SELECT
    USING (
        bucket_id = 'memos'
    );

-- Allow authenticated users to update files
CREATE POLICY "poc_allow_update"
    ON storage.objects FOR UPDATE
    USING (
        bucket_id = 'memos'
    );

-- Allow authenticated users to delete files
CREATE POLICY "poc_allow_delete"
    ON storage.objects FOR DELETE
    USING (
        bucket_id = 'memos'
    );

-- =============================================================================
-- VERIFICATION
-- =============================================================================
--
-- Confirm bucket exists:
--   SELECT * FROM storage.buckets WHERE id = 'memos';
--
-- Confirm policies exist:
--   SELECT policyname, cmd FROM pg_policies WHERE tablename = 'objects';
-- =============================================================================
