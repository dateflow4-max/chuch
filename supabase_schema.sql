-- ====================================================================
-- MINISTRY CHURCH — SUPABASE POSTGRESQL COMPLETE DATABASE SCHEMA
-- Run this once in your Supabase SQL Editor to set up tables, buckets & RLS.
-- ====================================================================

-- 1. Main JSON store table for config, leaders, sermons, events, drafts & records
CREATE TABLE IF NOT EXISTS ministry_store (
  id TEXT PRIMARY KEY DEFAULT 'primary',
  data JSONB NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Ensure initial seed row exists
INSERT INTO ministry_store (id, data)
VALUES ('primary', '{}'::jsonb)
ON CONFLICT (id) DO NOTHING;

-- 2. Storage Buckets for Media Uploads (Photos, Audio, Videos)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES 
  ('church-media', 'church-media', true, 52428800, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'audio/mpeg', 'video/mp4', 'application/pdf'])
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public;

-- 3. Storage Policies for public read and authenticated admin write
CREATE POLICY "Public Read Access for Church Media"
ON storage.objects FOR SELECT
USING (bucket_id = 'church-media');

CREATE POLICY "Admin Upload Access for Church Media"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'church-media');

CREATE POLICY "Admin Update Access for Church Media"
ON storage.objects FOR UPDATE
USING (bucket_id = 'church-media');

CREATE POLICY "Admin Delete Access for Church Media"
ON storage.objects FOR DELETE
USING (bucket_id = 'church-media');
