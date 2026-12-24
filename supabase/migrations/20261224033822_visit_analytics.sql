-- 자체 방문 집계 (GA4 와 별개). 날짜는 전부 Asia/Seoul 기준이며 서버가 계산해 넘긴다.
--
-- 조회 예 (일일 보고):
--   select day, visitors, views from public.visitors_daily
--    where day = (now() at time zone 'Asia/Seoul')::date - 1;
--   select path, views from public.page_views_daily
--    where day = (now() at time zone 'Asia/Seoul')::date - 1 order by views desc limit 20;
--   select source, visitors from public.source_daily
--    where day = (now() at time zone 'Asia/Seoul')::date - 1 order by visitors desc;
--
-- RLS 를 켜고 정책을 두지 않는다 → anon/authenticated 는 읽기·쓰기 모두 불가, service_role 만 접근.

create table if not exists public.visitors_daily (
  day date primary key,
  visitors integer not null default 0,
  views integer not null default 0
);

create table if not exists public.page_views_daily (
  day date not null,
  path text not null,
  views integer not null default 0,
  primary key (day, path)
);

create table if not exists public.source_daily (
  day date not null,
  source text not null check (source in ('search', 'direct', 'referral', 'ad')),
  visitors integer not null default 0,
  primary key (day, source)
);

-- 고유 방문자 중복 제거용. 날짜별로 바뀌는 HMAC 만 담고, 지난 날짜 행은 record_visit 이 지운다.
create table if not exists public.visitor_seen_daily (
  day date not null,
  visitor_hash text not null,
  primary key (day, visitor_hash)
);

alter table public.visitors_daily enable row level security;
alter table public.page_views_daily enable row level security;
alter table public.source_daily enable row level security;
alter table public.visitor_seen_daily enable row level security;

revoke all on public.visitors_daily, public.page_views_daily, public.source_daily, public.visitor_seen_daily
  from anon, authenticated;

create or replace function public.record_visit(
  p_day date,
  p_hash text,
  p_path text,
  p_source text
) returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  is_new integer;
begin
  insert into public.visitor_seen_daily (day, visitor_hash)
  values (p_day, p_hash)
  on conflict do nothing;
  get diagnostics is_new = row_count;

  insert into public.visitors_daily as v (day, visitors, views)
  values (p_day, is_new, 1)
  on conflict (day) do update
    set visitors = v.visitors + excluded.visitors, views = v.views + 1;

  insert into public.page_views_daily as p (day, path, views)
  values (p_day, p_path, 1)
  on conflict (day, path) do update set views = p.views + 1;

  -- 유입 경로는 방문자당 그날 첫 요청으로 한 번만.
  if is_new = 1 then
    insert into public.source_daily as s (day, source, visitors)
    values (p_day, p_source, 1)
    on conflict (day, source) do update set visitors = s.visitors + 1;
  end if;

  delete from public.visitor_seen_daily where day < p_day;
end;
$$;

revoke all on function public.record_visit(date, text, text, text) from public, anon, authenticated;
grant execute on function public.record_visit(date, text, text, text) to service_role;
