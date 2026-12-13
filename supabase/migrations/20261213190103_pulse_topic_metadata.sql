-- PuLsE additive migration; no existing rows rewritten or permissions widened.
alter table public.ummah_feed_posts
 add column if not exists pulse_title text check (char_length(pulse_title) between 1 and 84),
 add column if not exists pulse_text text check (char_length(pulse_text) between 1 and 1900),
 add column if not exists pulse_tags text[] check (cardinality(pulse_tags) between 1 and 8 and pulse_tags <@ array['quran','hadith','tafsir','prophets','debate','apologetics','polemics','women','family','shariah','fiqh','scholars','animals','food','space','prayer','community','technology','business','sports','daily-life']::text[]),
 add column if not exists pulse_entities text[] check (cardinality(pulse_entities)<=25),
 add column if not exists pulse_tag_method text check (pulse_tag_method in ('ai','local'));
create index if not exists pulse_post_tag_index on public.ummah_feed_posts using gin(pulse_tags);
create index if not exists pulse_post_entity_index on public.ummah_feed_posts using gin(pulse_entities);
create index if not exists pulse_post_author_latest on public.ummah_feed_posts(author_id,created_at desc);
create table if not exists public.pulse_topic_follows (
 user_id uuid not null references auth.users(id) on delete cascade,
 topic text not null check (topic in ('quran','hadith','tafsir','prophets','debate','apologetics','polemics','women','family','shariah','fiqh','scholars','animals','food','space','prayer','community','technology','business','sports','daily-life')),
 created_at timestamptz not null default now(),
 primary key(user_id,topic)
);
alter table public.pulse_topic_follows enable row level security;
revoke all on public.pulse_topic_follows from public,anon,authenticated;
grant select,insert,delete on public.pulse_topic_follows to authenticated;
grant select,insert,delete on public.pulse_topic_follows to service_role;
create policy "Pulse own topic interests read" on public.pulse_topic_follows for select to authenticated using ((select auth.uid())=user_id);
create policy "Pulse own topic interests add" on public.pulse_topic_follows for insert to authenticated with check ((select auth.uid())=user_id);
create policy "Pulse own topic interests remove" on public.pulse_topic_follows for delete to authenticated using ((select auth.uid())=user_id);
-- Server-only, no direct client access to viewer identities.
create table if not exists public.pulse_post_views (
 post_id uuid not null references public.ummah_feed_posts(id) on delete cascade,
 viewer_id uuid not null references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 primary key(post_id,viewer_id)
);
alter table public.pulse_post_views enable row level security;
revoke all on public.pulse_post_views from public,anon,authenticated;
grant select,insert,delete on public.pulse_post_views to service_role;
create or replace function public.pulse_view_counts(p_ids uuid[])
 returns table(post_id uuid,view_count bigint)
 language sql stable security invoker set search_path='' as $$
 select v.post_id,count(*) from public.pulse_post_views v
 where cardinality(p_ids)<=100 and v.post_id=any(p_ids) group by v.post_id
 $$;
revoke all on function public.pulse_view_counts(uuid[]) from public,anon,authenticated;
grant execute on function public.pulse_view_counts(uuid[]) to service_role;
