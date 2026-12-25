-- Paliwo: zapis w bazie (projekt Supabase „Eventura”). Idempotentne, dotyka tylko obiektów paliwo_*.
create table if not exists public.paliwo_dane (
  hash text primary key, data jsonb not null, rev bigint not null default 1, updated_at timestamptz not null default now());
create table if not exists public.paliwo_wersje (
  hash text not null references public.paliwo_dane(hash) on delete cascade, rev bigint not null, data jsonb not null, at timestamptz not null, primary key (hash, rev));
alter table public.paliwo_dane enable row level security;
alter table public.paliwo_wersje enable row level security;
revoke all on public.paliwo_dane, public.paliwo_wersje from anon, authenticated;

create or replace function public.paliwo_sprawdz(kod text) returns text language plpgsql security definer set search_path to '' as $$
declare h text := encode(sha256(convert_to(kod, 'UTF8')), 'hex');
begin
  if not exists (select 1 from public.paliwo_dane d where d.hash = h) then
    perform pg_sleep(1);
    raise exception 'zly_kod';
  end if;
  return h;
end $$;

create or replace function public.paliwo_nowy(kod text, dane jsonb) returns bigint language plpgsql security definer set search_path to '' as $$
begin
  if length(kod) < 8 or pg_column_size(dane) > 2000000 then raise exception 'zle_dane'; end if;
  if (select count(*) from public.paliwo_dane) >= 5 then raise exception 'pelny'; end if;
  insert into public.paliwo_dane (hash, data) values (encode(sha256(convert_to(kod, 'UTF8')), 'hex'), dane);
  return 1;
end $$;

-- data = null, gdy telefon ma już tę wersję
create or replace function public.paliwo_wczytaj(kod text, znana bigint) returns table (data jsonb, rev bigint) language plpgsql security definer set search_path to '' as $$
declare h text := public.paliwo_sprawdz(kod);
begin
  return query select case when d.rev = znana then null else d.data end, d.rev from public.paliwo_dane d where d.hash = h;
end $$;

-- null, gdy w bazie jest nowsza wersja (apka ją wczytuje, scala i ponawia); poprzedni stan trafia do historii
create or replace function public.paliwo_zapisz(kod text, dane jsonb, znana bigint) returns bigint language plpgsql security definer set search_path to '' as $$
declare h text := public.paliwo_sprawdz(kod); s public.paliwo_dane;
begin
  if pg_column_size(dane) > 2000000 then raise exception 'za_duze'; end if;
  select * into s from public.paliwo_dane d where d.hash = h for update;
  if s.rev <> znana then return null; end if;
  insert into public.paliwo_wersje (hash, rev, data, at) values (h, s.rev, s.data, s.updated_at);
  update public.paliwo_dane d set data = dane, rev = d.rev + 1, updated_at = clock_timestamp() where d.hash = h;
  -- zostaje 50 ostatnich wersji i ostatnia z każdego z 90 dni
  delete from public.paliwo_wersje w where w.hash = h
    and w.rev <= s.rev - 50
    and (w.at < now() - interval '90 days' or exists (select 1 from public.paliwo_wersje n where n.hash = h and n.rev > w.rev and n.at::date = w.at::date));
  return s.rev + 1;
end $$;

create or replace function public.paliwo_wersje_lista(kod text) returns table (rev bigint, at timestamptz, wyjazdy int, wydatki int) language plpgsql security definer set search_path to '' as $$
declare h text := public.paliwo_sprawdz(kod);
begin
  return query select w.rev, w.at, jsonb_array_length(w.data -> 'trips'),
    (select coalesce(sum(jsonb_array_length(t -> 'costs')), 0)::int from jsonb_array_elements(w.data -> 'trips') t)
    from public.paliwo_wersje w where w.hash = h order by w.rev desc limit 150;
end $$;

create or replace function public.paliwo_wersja(kod text, ktora bigint) returns jsonb language plpgsql security definer set search_path to '' as $$
declare h text := public.paliwo_sprawdz(kod);
begin
  return (select w.data from public.paliwo_wersje w where w.hash = h and w.rev = ktora);
end $$;

revoke all on function public.paliwo_sprawdz(text), public.paliwo_nowy(text, jsonb), public.paliwo_wczytaj(text, bigint), public.paliwo_zapisz(text, jsonb, bigint), public.paliwo_wersje_lista(text), public.paliwo_wersja(text, bigint) from public, anon, authenticated;
grant execute on function public.paliwo_nowy(text, jsonb), public.paliwo_wczytaj(text, bigint), public.paliwo_zapisz(text, jsonb, bigint), public.paliwo_wersje_lista(text), public.paliwo_wersja(text, bigint) to anon;
