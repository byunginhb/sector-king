-- Keep scheduled and manual ingestion from creating competing monthly reports.
create unique index if not exists news_reports_monthly_report_date_key
  on public.news_reports (report_date)
  where cover_keywords @> array['월간']::text[] or title like '%월간%';
