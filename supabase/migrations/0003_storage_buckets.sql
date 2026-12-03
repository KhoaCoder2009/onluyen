-- EXAMHUB Supabase Storage Bucket & Policies
-- Migration 0003: exam-media bucket for question diagrams and brand logos

INSERT INTO storage.buckets (id, name, public)
VALUES ('exam-media', 'exam-media', TRUE)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "exam_media_public_read"
  ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'exam-media');

CREATE POLICY "exam_media_admin_upload"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'exam-media' AND (SELECT private.is_admin()));

CREATE POLICY "exam_media_admin_update"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'exam-media' AND (SELECT private.is_admin()))
  WITH CHECK (bucket_id = 'exam-media' AND (SELECT private.is_admin()));

CREATE POLICY "exam_media_admin_delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'exam-media' AND (SELECT private.is_admin()));
