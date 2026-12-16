-- Allow read-only access to resources explicitly shared with a study group.
drop policy if exists sources_shared_group_read on public.sources;
create policy sources_shared_group_read on public.sources for select to authenticated using (
 exists(select 1 from public.resource_grants rg join public.group_members gm on gm.group_id=rg.group_id
 where rg.source_id=sources.id and rg.revoked_at is null and gm.user_id=auth.uid())
);
drop policy if exists chunks_shared_group_read on public.source_chunks;
create policy chunks_shared_group_read on public.source_chunks for select to authenticated using (
 exists(select 1 from public.sources s join public.resource_grants rg on rg.source_id=s.id
 join public.group_members gm on gm.group_id=rg.group_id
 where s.id=source_chunks.source_id and rg.revoked_at is null and gm.user_id=auth.uid())
);
drop policy if exists grants_shared_group_read on public.resource_grants;
create policy grants_shared_group_read on public.resource_grants for select to authenticated using (
 exists(select 1 from public.group_members gm where gm.group_id=resource_grants.group_id and gm.user_id=auth.uid())
);
drop policy if exists shared_private_source_storage_read on storage.objects;
create policy shared_private_source_storage_read on storage.objects for select to authenticated using (
 bucket_id='private-sources' and exists(
  select 1 from public.sources s join public.resource_grants rg on rg.source_id=s.id
  join public.group_members gm on gm.group_id=rg.group_id
  where s.object_path=storage.objects.name and rg.revoked_at is null and gm.user_id=auth.uid()
 )
);
