-- Storage and access rules for Lift Log, as applied to the database.
-- In short: a logged-in person who joined with an invite code can read and change their own documents,
-- and read the documents the other person shares (member, feed, talk). Private logs (log) are only for their owner.
-- Everyone else, logged in or not, gets nothing.

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- The two people who may use Lift Log. Only an invite code can add someone (see functions/join).
create table public.people (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'partner')),
  name text not null default '' check (char_length(name) <= 40),
  joined timestamptz not null default now()
);
create unique index one_owner on public.people (role) where role = 'owner';

create table private.invites (
  code_hash text primary key,
  role text not null check (role in ('owner', 'partner')),
  setup jsonb not null default '{}',
  expires timestamptz not null default now() + interval '30 days',
  used_at timestamptz,
  used_by uuid references auth.users (id) on delete set null
);

-- kind log: private. kind member, feed, talk: shared with the other person.
create table public.docs (
  owner uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('log', 'member', 'feed', 'talk')),
  id text not null check (char_length(id) between 1 and 160),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 300000),
  updated_at timestamptz not null default clock_timestamp(),
  primary key (owner, kind, id)
);

create function private.stamp() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := clock_timestamp(); return new; end $$;
create trigger stamp before insert or update on public.docs for each row execute function private.stamp();

create function private.is_person() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.people p where p.id = (select auth.uid())) $$;
revoke all on function private.is_person() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.is_person() to authenticated;

alter table public.people enable row level security;
alter table public.docs enable row level security;
alter table private.invites enable row level security;
revoke all on public.people, public.docs from anon, authenticated;
revoke all on private.invites from anon, authenticated;
grant select on public.people to authenticated;
grant select, insert, update, delete on public.docs to authenticated;
grant select, insert, update, delete on public.people, public.docs to service_role;

create policy "people see each other" on public.people for select to authenticated using ((select private.is_person()));
create policy "read own log and shared documents" on public.docs for select to authenticated
  using ((select private.is_person()) and (owner = (select auth.uid()) or kind in ('member', 'feed', 'talk')));
create policy "add own documents" on public.docs for insert to authenticated
  with check ((select private.is_person()) and owner = (select auth.uid()));
create policy "change own documents" on public.docs for update to authenticated
  using ((select private.is_person()) and owner = (select auth.uid())) with check ((select private.is_person()) and owner = (select auth.uid()));
create policy "delete own documents" on public.docs for delete to authenticated
  using ((select private.is_person()) and owner = (select auth.uid()));

-- Used by the join function only (service role).
create function public.invite_take(h text) returns boolean language sql security definer set search_path = '' as $$
  with t as (update private.invites set used_at = now() where code_hash = h and used_at is null and expires > now() returning 1) select exists (select 1 from t) $$;
create function public.invite_release(h text) returns void language sql security definer set search_path = '' as
$$ update private.invites set used_at = null where code_hash = h and used_by is null $$;
create function public.invite_finish(h text, uid uuid, who text) returns void language plpgsql security definer set search_path = '' as $$
declare i private.invites;
begin
  update private.invites set used_by = uid where code_hash = h and used_at is not null and used_by is null returning * into i;
  if not found then raise exception 'invite not taken'; end if;
  insert into public.people (id, role, name) values (uid, i.role, left(coalesce(who, ''), 40));
  insert into public.docs (owner, kind, id, data) values (uid, 'log', 'prefs', i.setup || jsonb_build_object('moved', 1, 'u', 1));
end $$;
revoke all on function public.invite_take(text), public.invite_release(text), public.invite_finish(text, uuid, text) from public, anon, authenticated;
grant execute on function public.invite_take(text), public.invite_release(text), public.invite_finish(text, uuid, text) to service_role;

-- Recovery codes: one per person, only a hash is stored, works once. Used by the password function only (service role).
create table private.recovery (
  uid uuid primary key references public.people (id) on delete cascade,
  code_hash text not null unique,
  made timestamptz not null default now(),
  used_at timestamptz
);
alter table private.recovery enable row level security;
revoke all on private.recovery from public, anon, authenticated;
create function public.recovery_set(who uuid, h text) returns void language sql security definer set search_path = '' as $$
  insert into private.recovery (uid, code_hash) values (who, h) on conflict (uid) do update set code_hash = excluded.code_hash, made = now(), used_at = null $$;
create function public.recovery_made(who uuid) returns timestamptz language sql stable security definer set search_path = '' as
$$ select made from private.recovery where uid = who and used_at is null $$;
create function public.recovery_take(h text, mail text) returns uuid language sql security definer set search_path = '' as $$
  update private.recovery r set used_at = now() from auth.users u
  where r.code_hash = h and r.used_at is null and u.id = r.uid and lower(u.email) = lower(mail) returning r.uid $$;
create function public.recovery_release(h text) returns void language sql security definer set search_path = '' as
$$ update private.recovery set used_at = null where code_hash = h $$;
revoke all on function public.recovery_set(uuid, text), public.recovery_made(uuid), public.recovery_take(text, text), public.recovery_release(text) from public, anon, authenticated;
grant execute on function public.recovery_set(uuid, text), public.recovery_made(uuid), public.recovery_take(text, text), public.recovery_release(text) to service_role;

-- Garmin keys: one per person, the key itself lies encrypted in Vault. Used by the garmin function only (service role).
create table private.garmin (
  uid uuid primary key references public.people (id) on delete cascade,
  secret uuid not null,
  added timestamptz not null default now()
);
alter table private.garmin enable row level security;
revoke all on private.garmin from public, anon, authenticated;
create function private.garmin_clean() returns trigger language plpgsql security definer set search_path = '' as
$$ begin delete from vault.secrets where id = old.secret; return old; end $$;
revoke all on function private.garmin_clean() from public, anon, authenticated;
create trigger garmin_clean after delete on private.garmin for each row execute function private.garmin_clean();
create function public.garmin_set(who uuid, k text) returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from private.garmin where uid = who;
  insert into private.garmin (uid, secret) values (who, vault.create_secret(k));
end $$;
create function public.garmin_added(who uuid) returns timestamptz language sql stable security definer set search_path = '' as
$$ select added from private.garmin where uid = who $$;
create function public.garmin_key(who uuid) returns text language sql stable security definer set search_path = '' as
$$ select s.decrypted_secret from private.garmin g join vault.decrypted_secrets s on s.id = g.secret where g.uid = who $$;
create function public.garmin_off(who uuid) returns void language sql security definer set search_path = '' as
$$ delete from private.garmin where uid = who $$;
revoke all on function public.garmin_set(uuid, text), public.garmin_added(uuid), public.garmin_key(uuid), public.garmin_off(uuid) from public, anon, authenticated;
grant execute on function public.garmin_set(uuid, text), public.garmin_added(uuid), public.garmin_key(uuid), public.garmin_off(uuid) to service_role;

-- Photos: a private bucket, each photo at person/workout/photo.jpg. The other person can open the photos of a workout
-- only while that workout is shared (it has a feed document).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 3000000, array['image/jpeg']) on conflict (id) do nothing;
create policy "see own photos and those of shared workouts" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (select private.is_person()) and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or exists (select 1 from public.docs d where d.kind = 'feed' and d.owner::text = (storage.foldername(objects.name))[1] and d.id = (storage.foldername(objects.name))[2])));
create policy "add own photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (select private.is_person()) and (storage.foldername(name))[1] = (select auth.uid())::text and array_length(storage.foldername(name), 1) = 2);
create policy "delete own photos" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (select private.is_person()) and (storage.foldername(name))[1] = (select auth.uid())::text);
