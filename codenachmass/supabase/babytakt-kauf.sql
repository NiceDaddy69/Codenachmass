-- Babytakt: Zugang nur mit Kauf (Digistore24)
-- Voraussetzung: supabase/babytakt.sql wurde bereits ausgeführt (babytakt-push.sql am besten auch).
-- Im Supabase SQL Editor ausführen. Das Skript kann gefahrlos erneut ausgeführt werden.
--
-- Nach dem Ausführen ist die Kaufpflicht noch AUS, es ändert sich für niemanden etwas. Einschalten:
--   update public.babytakt_kauf_config set pflicht = true where id = 1;
-- Wieder ausschalten: dasselbe mit false.
--
-- So hängt alles zusammen:
--   * Digistore24 meldet Kauf, Rückgabe und Rückbuchung an /api/babytakt-kauf (Vercel). Dort wird die
--     Signatur geprüft und die Meldung mit babytakt_kauf_melden() hier eingetragen.
--   * Ein Kauf gehört zu einer Familie, nicht zu einer Person. Eingeladene brauchen keinen eigenen.
--   * Familien, die es vor der Kaufpflicht schon gab, behalten ihren Zugang (families.bestand).
--   * Ohne Zugang kann eine Familie nichts mehr eintragen. Gelöscht wird nichts, und Lesen bleibt
--     erlaubt: Bekäme die App eine leere Liste, hielte sie die Einträge für gelöscht und würde sie
--     auch auf dem Handy entfernen.

-- ---------------------------------------------------------------- Tabellen
create table if not exists public.babytakt_kauf_config (
  id int primary key default 1 check (id = 1),
  pflicht boolean not null default false,
  secret text not null default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')
);
insert into public.babytakt_kauf_config (id) values (1) on conflict (id) do nothing;

create table if not exists public.babytakt_kaeufe (
  order_id text primary key check (char_length(order_id) between 1 and 60),
  product_id text not null,
  email text not null, -- klein geschrieben
  status text not null check (status in ('bezahlt', 'erstattet', 'rueckbuchung')),
  test boolean not null default false,
  payments text[] not null default '{}', -- schon verbuchte Zahlungen (transaction_id)
  family_id uuid references public.families (id) on delete set null,
  claimed_by uuid references auth.users (id) on delete set null, -- per Bestellnummer eingelöst
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists babytakt_kaeufe_email_idx on public.babytakt_kaeufe (email);
create index if not exists babytakt_kaeufe_family_idx on public.babytakt_kaeufe (family_id);

-- Fehlversuche beim Einlösen einer Bestellnummer
create table if not exists public.babytakt_kauf_versuche (
  user_id uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now()
);

-- Beim ersten Ausführen bekommen alle vorhandenen Familien bestand = true, spätere nicht mehr
alter table public.families add column if not exists bestand boolean not null default true;
alter table public.families alter column bestand set default false;

-- Nur für die Datenbank selbst: keine Regeln, keine Rechte für die App
alter table public.babytakt_kauf_config enable row level security;
alter table public.babytakt_kaeufe enable row level security;
alter table public.babytakt_kauf_versuche enable row level security;
revoke all on public.babytakt_kauf_config, public.babytakt_kaeufe, public.babytakt_kauf_versuche from anon, authenticated;

-- ---------------------------------------------------------------- Prüfung
create or replace function public.babytakt_familie_frei(fid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select not coalesce((select pflicht from public.babytakt_kauf_config where id = 1), false)
    or exists (select 1 from public.families where id = fid and bestand)
    or exists (select 1 from public.babytakt_kaeufe where family_id = fid and status = 'bezahlt');
$$;

-- Bezahlter Kauf der angemeldeten Person, der noch zu keiner Familie gehört.
-- Nur bestätigte Adressen zählen, sonst könnte man sich mit einer fremden E-Mail anmelden.
create or replace function public.babytakt_freier_kauf() returns text
language sql stable security definer set search_path = public as $$
  select k.order_id from public.babytakt_kaeufe k
  where k.status = 'bezahlt' and k.family_id is null and auth.uid() is not null
    and (k.claimed_by = auth.uid()
      or (k.claimed_by is null and k.email = (select lower(u.email) from auth.users u where u.id = auth.uid() and u.email_confirmed_at is not null)))
  order by k.created_at limit 1;
$$;

-- Kauf einer Familie zuordnen. false, wenn es keinen freien Kauf gibt.
create or replace function public.babytakt_kauf_zuordnen(fid uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update public.babytakt_kaeufe set family_id = fid, updated_at = now()
    where order_id = public.babytakt_freier_kauf() and family_id is null;
  return found;
end $$;

-- Neue Familie: braucht einen freien Kauf. Als Trigger, damit create_family() aus babytakt.sql
-- unverändert bleibt und ein erneutes Ausführen von babytakt.sql die Prüfung nicht entfernt.
create or replace function public.babytakt_familie_neu() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.babytakt_kauf_zuordnen(new.id) then return null; end if;
  if (select pflicht from public.babytakt_kauf_config where id = 1) then raise exception 'kein_kauf'; end if;
  update public.families set bestand = true where id = new.id; -- vor der Kaufpflicht angelegt
  return null;
end $$;
drop trigger if exists babytakt_familie_neu on public.families;
create trigger babytakt_familie_neu after insert on public.families
  for each row execute function public.babytakt_familie_neu();

-- ---------------------------------------------------------------- Schreibschutz ohne Zugang
-- "restrictive" gilt zusätzlich zu den Regeln aus babytakt.sql. Löschen bleibt erlaubt.
drop policy if exists items_kauf_insert on public.items;
create policy items_kauf_insert on public.items as restrictive for insert to authenticated
  with check (public.babytakt_familie_frei(family_id));
drop policy if exists items_kauf_update on public.items;
create policy items_kauf_update on public.items as restrictive for update to authenticated
  using (public.babytakt_familie_frei(family_id)) with check (public.babytakt_familie_frei(family_id));

do $$
begin
  if to_regclass('public.push_subs') is not null then
    drop policy if exists push_subs_kauf_insert on public.push_subs;
    create policy push_subs_kauf_insert on public.push_subs as restrictive for insert to authenticated
      with check (public.babytakt_familie_frei(family_id));
    drop policy if exists push_subs_kauf_update on public.push_subs;
    create policy push_subs_kauf_update on public.push_subs as restrictive for update to authenticated
      using (public.babytakt_familie_frei(family_id)) with check (public.babytakt_familie_frei(family_id));
  end if;
end $$;

-- ---------------------------------------------------------------- Funktionen für die App
-- Stand für die angemeldete Person; ordnet einen neuen Kauf dabei gleich der Familie zu
create or replace function public.babytakt_zugang() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  p boolean := coalesce((select pflicht from public.babytakt_kauf_config where id = 1), false);
  me uuid := auth.uid();
  fid uuid;
  frei boolean := false;
begin
  if me is not null then
    -- dieselbe Auswahl wie in der App: die zuerst betretene Familie
    select family_id into fid from public.family_members where user_id = me order by joined_at limit 1;
    if fid is null then
      frei := public.babytakt_freier_kauf() is not null;
    else
      frei := public.babytakt_familie_frei(fid);
      if p and not frei then frei := public.babytakt_kauf_zuordnen(fid); end if;
    end if;
  end if;
  return jsonb_build_object('pflicht', p, 'user', me, 'frei', frei or not p,
    'bestand', coalesce((select bestand from public.families where id = fid), false));
end $$;

-- Mit einer anderen E-Mail-Adresse gekauft: Bestellnummer und Kauf-Adresse eingeben.
-- Antwort: 'ok' | 'unbekannt' | 'vergeben' | 'zu_viele' (keine Ausnahme, sonst ginge der Zähler verloren)
create or replace function public.babytakt_kauf_einloesen(p_order text, p_email text) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); k public.babytakt_kaeufe;
begin
  if me is null then raise exception 'not_signed_in'; end if;
  delete from public.babytakt_kauf_versuche where at < now() - interval '1 hour';
  if (select count(*) from public.babytakt_kauf_versuche where user_id = me) >= 10 then return 'zu_viele'; end if;
  select * into k from public.babytakt_kaeufe
    where upper(order_id) = upper(trim(p_order)) and email = lower(trim(p_email)) and status = 'bezahlt'
    for update;
  if k.order_id is null then
    insert into public.babytakt_kauf_versuche (user_id) values (me);
    return 'unbekannt';
  end if;
  if k.family_id is not null or (k.claimed_by is not null and k.claimed_by <> me) then return 'vergeben'; end if;
  update public.babytakt_kaeufe set claimed_by = me, updated_at = now() where order_id = k.order_id;
  return 'ok';
end $$;

-- ---------------------------------------------------------------- Meldung von Digistore24
-- Wird nur von /api/babytakt-kauf aufgerufen, nach geprüfter Signatur.
-- Digistore24 kann dieselbe Meldung mehrfach schicken; das ändert dann nichts.
create or replace function public.babytakt_kauf_melden(
  p_secret text, p_event text, p_order text, p_product text, p_email text, p_transaction text, p_test boolean
) returns text
language plpgsql security definer set search_path = public as $$
declare k public.babytakt_kaeufe; neu text;
begin
  if p_secret is null or p_secret <> (select secret from public.babytakt_kauf_config where id = 1) then
    raise exception 'nicht erlaubt' using errcode = '42501';
  end if;
  neu := case p_event when 'on_payment' then 'bezahlt' when 'on_refund' then 'erstattet' when 'on_chargeback' then 'rueckbuchung' end;
  if neu is null then return 'ignoriert'; end if;

  -- Auch eine Rückgabe ohne bekannten Kauf wird vermerkt: Kommt die Zahlung verspätet an, bleibt es dabei
  insert into public.babytakt_kaeufe (order_id, product_id, email, status, test, payments)
    values (p_order, p_product, lower(trim(p_email)), neu, coalesce(p_test, false),
      case when neu = 'bezahlt' and p_transaction <> '' then array[p_transaction] else '{}' end)
    on conflict (order_id) do nothing;
  if found then return neu; end if;

  select * into k from public.babytakt_kaeufe where order_id = p_order for update;
  if neu = 'bezahlt' then
    if k.status <> 'bezahlt' then
      -- Nach einer Rückgabe oder Rückbuchung schaltet nur eine wirklich neue Zahlung wieder frei
      if coalesce(p_transaction, '') = '' or p_transaction = any (k.payments) or cardinality(k.payments) = 0 then
        return 'unverändert';
      end if;
    end if;
    update public.babytakt_kaeufe set status = 'bezahlt', updated_at = now(),
      payments = case when coalesce(p_transaction, '') = '' or p_transaction = any (payments) then payments else payments || p_transaction end
      where order_id = p_order;
  else
    update public.babytakt_kaeufe set status = neu, updated_at = now() where order_id = p_order;
    -- Mitteilungen aufs Handy beenden; nach einem neuen Kauf melden sich die Handys selbst wieder an
    if k.family_id is not null and to_regclass('public.push_subs') is not null and not public.babytakt_familie_frei(k.family_id) then
      execute 'delete from public.push_subs where family_id = $1' using k.family_id;
    end if;
  end if;
  return neu;
end $$;

-- ---------------------------------------------------------------- Rechte
revoke all on function public.babytakt_familie_frei(uuid), public.babytakt_freier_kauf(), public.babytakt_kauf_zuordnen(uuid),
  public.babytakt_familie_neu(), public.babytakt_zugang(), public.babytakt_kauf_einloesen(text, text),
  public.babytakt_kauf_melden(text, text, text, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.babytakt_familie_frei(uuid), public.babytakt_kauf_einloesen(text, text) to authenticated;
grant execute on function public.babytakt_zugang() to anon, authenticated;
grant execute on function public.babytakt_kauf_melden(text, text, text, text, text, text, boolean) to anon; -- geschützt durch das Geheimnis

-- Zum Schluss: Dieses Geheimnis bei Vercel als BABYTAKT_KAUF_SECRET eintragen
select secret as "BABYTAKT_KAUF_SECRET für Vercel", pflicht as "Kaufpflicht an?" from public.babytakt_kauf_config where id = 1;
