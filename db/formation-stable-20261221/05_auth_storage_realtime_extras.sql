-- Parts of the SIB project that `supabase db dump` does NOT include (managed schemas auth/storage, realtime publication).
-- Captured from the live project on 2026-12-21. Run AFTER restoring schema.sql + data.sql (and after the public.* functions exist).
-- Whole-site items (not only Formation): without the auth triggers new sign-ups would NOT get a profile row.

-- ===== 1. Triggers on auth.users (functions live in public and are in the normal dump) =====
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
CREATE TRIGGER sib_new_member AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.sib_new_member();

-- ===== 2. Storage buckets (definitions only; file CONTENTS are not in any database backup) =====
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('avatars','avatars',true,5242880,'{image/jpeg,image/png,image/webp}'::text[]),
 ('clinical-case-files','clinical-case-files',false,15728640,'{image/jpeg,image/png,image/webp,application/pdf}'::text[]),
 ('group-avatars','group-avatars',true,2097152,'{image/png,image/jpeg,image/webp}'::text[]),
 ('group-files','group-files',false,15728640,'{application/msword,application/pdf,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.wordprocessingml.document,audio/aac,audio/mp4,audio/mpeg,audio/ogg,audio/wav,audio/webm,audio/x-m4a,image/gif,image/jpeg,image/png,image/webp,text/csv,text/plain}'::text[]),
 ('institution-applications','institution-applications',false,10485760,'{image/jpeg,image/png,image/webp,application/pdf}'::text[]),
 ('institution-assets','institution-assets',true,5242880,'{image/jpeg,image/png,image/webp}'::text[]),
 ('institution-docs','institution-docs',false,15728640,'{image/jpeg,image/png,image/webp,application/pdf}'::text[]),
 ('research-files','research-files',false,15728640,'{application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,image/jpeg,image/png,image/tiff}'::text[]),
 ('verification-docs','verification-docs',false,null,null)
on conflict (id) do update set public=excluded.public, file_size_limit=excluded.file_size_limit, allowed_mime_types=excluded.allowed_mime_types;

-- ===== 3. Storage policies on storage.objects (27) =====
create policy "avatars are public" on storage.objects as permissive for select to public using ((bucket_id = 'avatars'::text));
create policy "ccf delete" on storage.objects as permissive for delete to authenticated using (((bucket_id = 'clinical-case-files'::text) AND (((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text) OR sib_is_admin())));
create policy "ccf insert" on storage.objects as permissive for insert to authenticated with check (((bucket_id = 'clinical-case-files'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text) AND sib_can_contribute()));
create policy "ccf read" on storage.objects as permissive for select to authenticated using ((bucket_id = 'clinical-case-files'::text));
create policy "inst apps delete" on storage.objects as permissive for delete to authenticated using (((bucket_id = 'institution-applications'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));
create policy "inst apps insert" on storage.objects as permissive for insert to authenticated with check (((bucket_id = 'institution-applications'::text) AND ((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text)));
create policy "inst apps read" on storage.objects as permissive for select to authenticated using (((bucket_id = 'institution-applications'::text) AND (((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text) OR (EXISTS ( SELECT 1 FROM (institution_applications a JOIN institution_posts p ON ((p.id = a.post_id))) WHERE ((a.doc_path = objects.name) AND sib_inst_can_kind(a.institution_id, p.kind)))))));
create policy "inst assets delete" on storage.objects as permissive for delete to authenticated using (((bucket_id = 'institution-assets'::text) AND sib_inst_manage(sib_try_uuid((storage.foldername(name))[1]))));
create policy "inst assets insert" on storage.objects as permissive for insert to authenticated with check (((bucket_id = 'institution-assets'::text) AND sib_inst_manage(sib_try_uuid((storage.foldername(name))[1]))));
create policy "inst assets update" on storage.objects as permissive for update to authenticated using (((bucket_id = 'institution-assets'::text) AND sib_inst_manage(sib_try_uuid((storage.foldername(name))[1]))));
create policy "inst docs delete" on storage.objects as permissive for delete to authenticated using (((bucket_id = 'institution-docs'::text) AND (sib_inst_manage(sib_try_uuid((storage.foldername(name))[1])) OR sib_is_admin())));
create policy "inst docs insert" on storage.objects as permissive for insert to authenticated with check (((bucket_id = 'institution-docs'::text) AND sib_inst_manage(sib_try_uuid((storage.foldername(name))[1]))));
create policy "inst docs read" on storage.objects as permissive for select to authenticated using (((bucket_id = 'institution-docs'::text) AND (sib_inst_manage(sib_try_uuid((storage.foldername(name))[1])) OR sib_is_admin())));
create policy "sib group avatar upload" on storage.objects as permissive for insert to authenticated with check (((bucket_id = 'group-avatars'::text) AND (EXISTS ( SELECT 1 FROM research_groups g WHERE (((g.id)::text = (storage.foldername(objects.name))[1]) AND sib_owner(g.id))))));
create policy "users update own avatar" on storage.objects as permissive for update to authenticated using (((bucket_id = 'avatars'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
create policy "users upload own avatar" on storage.objects as permissive for insert to authenticated with check (((bucket_id = 'avatars'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
create policy "vdocs delete own or admin" on storage.objects as permissive for delete to authenticated using (((bucket_id = 'verification-docs'::text) AND (((storage.foldername(name))[1] = (auth.uid())::text) OR sib_is_admin())));
create policy "vdocs read own or admin" on storage.objects as permissive for select to authenticated using (((bucket_id = 'verification-docs'::text) AND (((storage.foldername(name))[1] = (auth.uid())::text) OR sib_is_admin())));
create policy "vdocs upload own" on storage.objects as permissive for insert to authenticated with check (((bucket_id = 'verification-docs'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text)));
create policy sib_f_add on storage.objects as permissive for insert to authenticated with check (((bucket_id = 'group-files'::text) AND (EXISTS ( SELECT 1 FROM research_group_members m WHERE (((m.group_id)::text = (storage.foldername(objects.name))[1]) AND sib_member(m.group_id))))));
create policy sib_f_del on storage.objects as permissive for delete to authenticated using (((bucket_id = 'group-files'::text) AND (EXISTS ( SELECT 1 FROM research_group_members m WHERE (((m.group_id)::text = (storage.foldername(objects.name))[1]) AND (sib_owner(m.group_id) OR (sib_member(m.group_id) AND (objects.owner_id = (auth.uid())::text))))))));
create policy sib_f_read on storage.objects as permissive for select to authenticated using (((bucket_id = 'group-files'::text) AND (EXISTS ( SELECT 1 FROM research_group_members m WHERE (((m.group_id)::text = (storage.foldername(objects.name))[1]) AND sib_member(m.group_id))))));
create policy sib_r_add on storage.objects as permissive for insert to authenticated with check (((bucket_id = 'research-files'::text) AND ((storage.foldername(name))[1] = (auth.uid())::text) AND (lower(storage.extension(name)) = ANY (ARRAY['pdf'::text, 'doc'::text, 'docx'::text, 'xls'::text, 'xlsx'::text, 'jpg'::text, 'jpeg'::text, 'png'::text, 'tif'::text, 'tiff'::text])) AND (EXISTS ( SELECT 1 FROM researches r WHERE (((r.id)::text = (storage.foldername(objects.name))[2]) AND (r.author_id = auth.uid()) AND (r.status = 'pending'::text))))));
create policy sib_r_co on storage.objects as permissive for select to authenticated using (((bucket_id = 'research-files'::text) AND (EXISTS ( SELECT 1 FROM research_authors a WHERE (((a.research_id)::text = (storage.foldername(objects.name))[2]) AND (a.user_id = auth.uid()) AND (a.status = ANY (ARRAY['pending'::text, 'accepted'::text])))))));
create policy sib_r_del on storage.objects as permissive for delete to authenticated using (((bucket_id = 'research-files'::text) AND (is_admin() OR (((storage.foldername(name))[1] = (auth.uid())::text) AND (NOT (EXISTS ( SELECT 1 FROM researches r WHERE (((r.id)::text = (storage.foldername(objects.name))[2]) AND (r.status = 'approved'::text)))))))));
create policy sib_r_own on storage.objects as permissive for select to authenticated using (((bucket_id = 'research-files'::text) AND (((storage.foldername(name))[1] = (auth.uid())::text) OR is_admin())));
create policy sib_r_public on storage.objects as permissive for select to anon, authenticated using (((bucket_id = 'research-files'::text) AND (EXISTS ( SELECT 1 FROM researches r WHERE (((r.id)::text = (storage.foldername(objects.name))[2]) AND ((r.author_id)::text = (storage.foldername(objects.name))[1]) AND (r.status = 'approved'::text))))));

-- ===== 4. Realtime publication =====
alter publication supabase_realtime add table public.clinical_notifications;
alter publication supabase_realtime add table public.dm_conversations;
alter publication supabase_realtime add table public.dm_messages;
alter publication supabase_realtime add table public.group_messages;
alter publication supabase_realtime add table public.group_research_assets;
alter publication supabase_realtime add table public.group_research_comments;
alter publication supabase_realtime add table public.group_research_documents;
alter publication supabase_realtime add table public.group_research_sections;
