-- Babytakt: Konten, Familien und gemeinsamer Abgleich
-- Einmal im Supabase SQL Editor ausführen. Das Skript kann gefahrlos erneut ausgeführt werden.

-- ---------------------------------------------------------------- Tabellen
create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Unsere Familie',
  invite_code text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.family_members (
  family_id uuid not null references public.families (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  who text not null default 'papa' check (who in ('papa', 'mama', 'andere')),
  joined_at timestamptz not null default now(),
  primary key (family_id, user_id)
);
create index if not exists family_members_user_idx on public.family_members (user_id);

-- Jeder Eintrag (Schlaf, Trinken, Windel, Messung, To-do, Meilenstein …) ist eine Zeile.
-- Gelöschtes bleibt als deleted = true stehen, damit das andere Handy davon erfährt.
create table if not exists public.items (
  family_id uuid not null references public.families (id) on delete cascade,
  coll text not null check (char_length(coll) <= 20),
  id text not null check (char_length(id) <= 60),
  kid_id text check (char_length(kid_id) <= 60),
  data jsonb not null default '{}'::jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (family_id, coll, id),
  constraint items_size check (pg_column_size(data) < 400000)
);
create index if not exists items_family_updated_idx on public.items (family_id, updated_at);

-- Zeitstempel und Autor setzt immer der Server
create or replace function public.items_touch() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;
drop trigger if exists items_touch on public.items;
create trigger items_touch before insert or update on public.items
  for each row execute function public.items_touch();

-- ---------------------------------------------------------------- Schutzregeln (RLS)
alter table public.families enable row level security;
alter table public.family_members enable row level security;
alter table public.items enable row level security;

create or replace function public.is_member(fid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.family_members where family_id = fid and user_id = auth.uid());
$$;

drop policy if exists families_read on public.families;
create policy families_read on public.families for select to authenticated using (public.is_member(id));
drop policy if exists families_rename on public.families;
create policy families_rename on public.families for update to authenticated using (public.is_member(id)) with check (public.is_member(id));

drop policy if exists members_read on public.family_members;
create policy members_read on public.family_members for select to authenticated using (public.is_member(family_id));
drop policy if exists members_update_self on public.family_members;
create policy members_update_self on public.family_members for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists items_all on public.items;
create policy items_all on public.items for all to authenticated
  using (public.is_member(family_id)) with check (public.is_member(family_id));

-- ---------------------------------------------------------------- Funktionen für die App
-- Neue Familie anlegen (die eigene Person wird Mitglied)
create or replace function public.create_family(p_who text default 'papa') returns uuid
language plpgsql security definer set search_path = public as $$
declare fid uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  insert into public.families (created_by) values (auth.uid()) returning id into fid;
  insert into public.family_members (family_id, user_id, who)
    values (fid, auth.uid(), coalesce(nullif(p_who, ''), 'papa'));
  return fid;
end $$;

-- Mit Einladungscode beitreten (höchstens 6 Personen je Familie)
create or replace function public.join_family(p_code text, p_who text default 'mama') returns uuid
language plpgsql security definer set search_path = public as $$
declare fid uuid; n int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select id into fid from public.families where invite_code = lower(trim(p_code));
  if fid is null then raise exception 'invite_not_found'; end if;
  select count(*) into n from public.family_members where family_id = fid;
  if n >= 6 and not public.is_member(fid) then raise exception 'family_full'; end if;
  insert into public.family_members (family_id, user_id, who)
    values (fid, auth.uid(), coalesce(nullif(p_who, ''), 'mama'))
    on conflict (family_id, user_id) do nothing;
  return fid;
end $$;

-- Neuen Einladungscode erzeugen (der alte Link funktioniert dann nicht mehr)
create or replace function public.new_invite_code(p_family uuid) returns text
language plpgsql security definer set search_path = public as $$
declare c text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 12);
begin
  if not public.is_member(p_family) then raise exception 'not_member'; end if;
  update public.families set invite_code = c where id = p_family;
  return c;
end $$;

-- Familie verlassen; ist danach niemand mehr drin, wird sie mit allen Daten gelöscht
create or replace function public.leave_family(p_family uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.family_members where family_id = p_family and user_id = auth.uid();
  delete from public.families f where f.id = p_family
    and not exists (select 1 from public.family_members m where m.family_id = f.id);
end $$;

-- Konto vollständig löschen: Mitgliedschaften, verwaiste Familien samt Daten, Anmeldung
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  delete from public.family_members where user_id = me;
  delete from public.families f
    where not exists (select 1 from public.family_members m where m.family_id = f.id)
      and (f.created_by = me or f.created_by is null);
  delete from auth.users where id = me;
end $$;

-- ---------------------------------------------------------------- Rechte
revoke all on public.families, public.family_members, public.items from anon;
-- Nur der Name der Familie und die eigene Rolle dürfen direkt geändert werden
grant select on public.families to authenticated;
grant update (name) on public.families to authenticated;
grant select on public.family_members to authenticated;
grant update (who) on public.family_members to authenticated;
grant select, insert, update, delete on public.items to authenticated;
revoke all on function public.is_member(uuid), public.create_family(text), public.join_family(text, text),
  public.new_invite_code(uuid), public.leave_family(uuid), public.delete_my_account() from public, anon;
grant execute on function public.is_member(uuid), public.create_family(text), public.join_family(text, text),
  public.new_invite_code(uuid), public.leave_family(uuid), public.delete_my_account() to authenticated;

-- ---------------------------------------------------------------- Live-Abgleich
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'items') then
    alter publication supabase_realtime add table public.items;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'family_members') then
    alter publication supabase_realtime add table public.family_members;
  end if;
end $$;
