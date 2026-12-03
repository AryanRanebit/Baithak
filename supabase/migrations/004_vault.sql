-- ===========================================
-- MIGRATION: 004_vault
-- ===========================================
-- The Vault: PDFs, notes and links. Files live in a private Storage bucket,
-- metadata lives in public.resources.

CREATE TABLE IF NOT EXISTS public.resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL DEFAULT 'Unknown',
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  description TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('pdf', 'note', 'link')),
  body TEXT,                -- note text
  file_path TEXT,           -- storage key inside the 'vault' bucket
  file_name TEXT,
  file_size INTEGER,
  link_url TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  subject_id UUID REFERENCES public.subjects(id) ON DELETE SET NULL,
  visibility TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('public', 'private')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  -- each kind must carry its own content
  CONSTRAINT resources_kind_content CHECK (
    (kind = 'pdf'  AND file_path IS NOT NULL) OR
    (kind = 'note' AND body IS NOT NULL) OR
    (kind = 'link' AND link_url ~* '^https?://')
  )
);

CREATE INDEX IF NOT EXISTS idx_resources_owner ON public.resources(owner_id);
CREATE INDEX IF NOT EXISTS idx_resources_public ON public.resources(visibility, created_at DESC);

ALTER TABLE public.resources ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Read public or own resources"
  ON public.resources FOR SELECT
  TO authenticated
  USING (visibility = 'public' OR owner_id = auth.uid());

CREATE POLICY "Insert own resources"
  ON public.resources FOR INSERT
  TO authenticated
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Update own resources"
  ON public.resources FOR UPDATE
  TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Delete own resources"
  ON public.resources FOR DELETE
  TO authenticated
  USING (owner_id = auth.uid());

-- Private bucket, PDFs only, 10 MB max per file (free tier allows more, this keeps 1 GB total safe)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('vault', 'vault', false, 10485760, ARRAY['application/pdf'])
ON CONFLICT (id) DO NOTHING;

-- Files are stored as {user_id}/{uuid}.pdf
CREATE POLICY "Vault: upload into own folder"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'vault' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Vault: read own files or files of public resources"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'vault' AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR EXISTS (
        SELECT 1 FROM public.resources r
        WHERE r.file_path = storage.objects.name AND r.visibility = 'public'
      )
    )
  );

CREATE POLICY "Vault: delete own files"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'vault' AND (storage.foldername(name))[1] = auth.uid()::text);
