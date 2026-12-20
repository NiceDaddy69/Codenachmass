-- Babytakt: Update für den Schlaf-Hinweis als Mitteilung
-- Für Projekte, in denen supabase/babytakt-push.sql schon ausgeführt wurde.
-- Einmal im Supabase SQL Editor ausführen. Kann gefahrlos erneut ausgeführt werden.
-- (Inhalt entspricht den betreffenden Teilen von babytakt-push.sql.)

-- Schlaf-Hinweis auf diesem Handy (Schalter "Hinweis vor dem nächsten Schläfchen")
alter table public.push_subs add column if not exists nap boolean not null default true;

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
  ), rems as (
    -- fällig, wenn die Uhrzeit höchstens 10 Minuten zurückliegt (fängt Verzögerungen ab)
    select endpoint, p256dh, auth, rem_id, (lt - make_interval(mins => delta))::date as day,
           txt as title, 'Erinnerung · ' || hm || ' Uhr' as body, 'rem-' || rem_id as tag
    from (select *, ((extract(hour from lt)::int * 60 + extract(minute from lt)::int - rm) % 1440 + 1440) % 1440 as delta from base) x
    where delta < 10
  ), napbase as (
    -- Schlaf-Hinweis: die App legt die Vorhersage (napAt, Millisekunden) im Eintrag "live" des Kindes ab
    select s.endpoint, s.p256dh, s.auth, s.tz, i.id as kid, i.data,
           to_timestamp((i.data->>'napAt')::bigint / 1000.0) as nap_at,
           left(coalesce(nullif(k.data->>'baby', ''), 'Euer Baby'), 30) as baby
    from public.push_subs s
    join public.family_members m on m.family_id = s.family_id and m.user_id = s.user_id
    join public.items i on i.family_id = s.family_id and i.coll = 'live' and not i.deleted
    left join public.items k on k.family_id = s.family_id and k.coll = 'kid' and k.id = i.id and not k.deleted
    where s.nap
      and i.data->>'napAt' ~ '^[0-9]{12,14}$'
      and i.data->>'sleepStart' is null
  ), naps as (
    -- 10 Minuten vorher, nicht nachts (nur zwischen 6 und 22 Uhr Ortszeit), einmal pro Aufwachen
    select endpoint, p256dh, auth,
           'nap:' || kid || ':' || coalesce(data->>'napFor', data->>'napAt') as rem_id,
           (now() at time zone tz)::date as day,
           baby || ' wird bald müde' as title,
           case when data->>'napKind' = 'bed'
             then 'Schlafenszeit heute voraussichtlich gegen ' || to_char(nap_at at time zone tz, 'HH24:MI') || ' Uhr.'
             else 'Nächstes Schläfchen voraussichtlich gegen ' || to_char(nap_at at time zone tz, 'HH24:MI') || ' Uhr.'
           end as body,
           'nap-' || kid as tag
    from napbase
    where now() >= nap_at - interval '10 minutes'
      and now() < nap_at + interval '5 minutes'
      and extract(hour from nap_at at time zone tz) between 6 and 21
  ), due as (
    select * from rems union all select * from naps
  ), fresh as (
    insert into public.push_sent (endpoint, rem_id, day)
    select endpoint, rem_id, day from due
    on conflict do nothing
    returning endpoint, rem_id, day
  )
  select jsonb_agg(jsonb_build_object(
           'endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth,
           'title', d.title, 'body', d.body, 'tag', d.tag)),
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
