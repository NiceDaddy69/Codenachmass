-- Babytakt: Mitteilungen aufs Handy, auch wenn die App geschlossen ist
-- Voraussetzung: supabase/babytakt.sql wurde bereits ausgeführt.
-- Einmal im Supabase SQL Editor ausführen. Das Skript kann gefahrlos erneut ausgeführt werden.
--
-- Ablauf: Jede Minute schaut die Datenbank nach fälligen Erinnerungen (Tabelle items, coll = 'rem')
-- und schickt sie an /api/babytakt-push auf Vercel. Dort werden sie verschlüsselt an den
-- Mitteilungsdienst des Handys (Apple, Google, Mozilla) übergeben.

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- ---------------------------------------------------------------- Tabellen
-- Ein Eintrag pro Handy, auf dem Mitteilungen eingeschaltet sind
create table if not exists public.push_subs (
  endpoint text primary key check (char_length(endpoint) <= 1000 and endpoint like 'https://%'),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  family_id uuid not null references public.families (id) on delete cascade,
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  tz text not null default 'Europe/Berlin' check (char_length(tz) <= 60),
  created_at timestamptz not null default now()
);
create index if not exists push_subs_family_idx on public.push_subs (family_id);

-- Merkt sich, welche Erinnerung an welchem Tag schon an welches Handy ging (wird nach 3 Tagen gelöscht)
create table if not exists public.push_sent (
  endpoint text not null references public.push_subs (endpoint) on delete cascade,
  rem_id text not null,
  day date not null,
  primary key (endpoint, rem_id, day)
);

-- Adresse des Versanddienstes und gemeinsames Geheimnis mit Vercel. Nur für die Datenbank selbst lesbar.
create table if not exists public.babytakt_push_config (
  id int primary key default 1 check (id = 1),
  url text not null,
  secret text not null default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')
);
insert into public.babytakt_push_config (id, url) values (1, 'https://www.codenachmass.de/api/babytakt-push')
  on conflict (id) do nothing;

-- Zeitzone prüfen, damit ein falscher Wert nie den Minutentakt stört; Konto immer vom Server
create or replace function public.push_subs_check() returns trigger
language plpgsql as $$
begin
  if not exists (select 1 from pg_timezone_names where name = new.tz) then new.tz := 'Europe/Berlin'; end if;
  new.user_id := auth.uid();
  return new;
end $$;
drop trigger if exists push_subs_check on public.push_subs;
create trigger push_subs_check before insert or update on public.push_subs
  for each row execute function public.push_subs_check();

-- ---------------------------------------------------------------- Schutzregeln (RLS)
alter table public.push_subs enable row level security;
alter table public.push_sent enable row level security;
alter table public.babytakt_push_config enable row level security;

drop policy if exists push_subs_own on public.push_subs;
create policy push_subs_own on public.push_subs for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.is_member(family_id));

revoke all on public.push_subs, public.push_sent, public.babytakt_push_config from anon, authenticated;
grant select, insert, update, delete on public.push_subs to authenticated;

-- ---------------------------------------------------------------- Minutentakt
create or replace function public.babytakt_push_tick() returns int
language plpgsql security definer set search_path = public, extensions as $$
declare
  cfg public.babytakt_push_config;
  msgs jsonb;
  n int;
begin
  select * into cfg from public.babytakt_push_config where id = 1;
  if cfg.url is null then return 0; end if;

  delete from public.push_sent where day < current_date - 3;

  with base as (
    select s.endpoint, s.p256dh, s.auth, i.id as rem_id,
           left(coalesce(i.data->>'text', 'Erinnerung'), 80) as txt, i.data->>'time' as hm,
           now() at time zone s.tz as lt,
           split_part(i.data->>'time', ':', 1)::int * 60 + split_part(i.data->>'time', ':', 2)::int as rm
    from public.push_subs s
    join public.family_members m on m.family_id = s.family_id and m.user_id = s.user_id
    join public.items i on i.family_id = s.family_id and i.coll = 'rem' and not i.deleted
    where i.data->>'on' = 'true'
      and i.data->>'time' ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'
  ), due as (
    -- fällig, wenn die Uhrzeit höchstens 10 Minuten zurückliegt (fängt Verzögerungen ab)
    select *, (lt - make_interval(mins => delta))::date as day
    from (select *, ((extract(hour from lt)::int * 60 + extract(minute from lt)::int - rm) % 1440 + 1440) % 1440 as delta from base) x
    where delta < 10
  ), fresh as (
    insert into public.push_sent (endpoint, rem_id, day)
    select endpoint, rem_id, day from due
    on conflict do nothing
    returning endpoint, rem_id, day
  )
  select jsonb_agg(jsonb_build_object(
           'endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth,
           'title', d.txt, 'body', 'Erinnerung · ' || d.hm || ' Uhr', 'tag', 'rem-' || d.rem_id)),
         count(*)
    into msgs, n
  from due d join fresh f on f.endpoint = d.endpoint and f.rem_id = d.rem_id and f.day = d.day;

  if n > 0 then
    perform net.http_post(
      url := cfg.url,
      body := jsonb_build_object('messages', msgs),
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-babytakt-secret', cfg.secret),
      timeout_milliseconds := 20000
    );
  end if;
  return coalesce(n, 0);
end $$;
revoke all on function public.babytakt_push_tick() from public, anon, authenticated;

-- Vercel meldet Handys zurück, die Mitteilungen abbestellt haben (Antwort 404/410)
create or replace function public.babytakt_push_gone(p_secret text, p_endpoints text[]) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if p_secret is null or p_secret <> (select secret from public.babytakt_push_config where id = 1) then
    raise exception 'nicht erlaubt' using errcode = '42501';
  end if;
  delete from public.push_subs where endpoint = any (p_endpoints);
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.babytakt_push_gone(text, text[]) from public;
grant execute on function public.babytakt_push_gone(text, text[]) to anon, authenticated;

select cron.schedule('babytakt-push', '* * * * *', 'select public.babytakt_push_tick()');

-- Zum Schluss: Dieses Geheimnis bei Vercel als BABYTAKT_PUSH_SECRET eintragen
select secret as "BABYTAKT_PUSH_SECRET für Vercel" from public.babytakt_push_config where id = 1;
