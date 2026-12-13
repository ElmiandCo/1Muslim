-- Explicit stored type, derived from the durable PuLsE metadata so older clients
-- and all future publishers cannot accidentally disagree about the post's type.
alter table public.ummah_feed_posts
 add column post_type text generated always as
 (case when pulse_title is not null and pulse_text is not null then 'pulse'::text else 'community'::text end) stored;
alter table public.ummah_feed_posts alter column post_type set not null;
create index if not exists ummah_feed_posts_type_created_idx on public.ummah_feed_posts(post_type,created_at desc);
-- Attribution is the surface where the interaction happened, not the target post type.
-- Never guess historical attribution. Existing rows get unknown, not community.
alter table public.ummah_post_comments add column interaction_source text not null default 'unknown' check(interaction_source in ('pulse','profile','community','home','hudhud','unknown'));
alter table public.ummah_post_reactions add column interaction_source text not null default 'unknown' check(interaction_source in ('pulse','profile','community','home','hudhud','unknown'));
alter table public.ummah_post_shares add column interaction_source text not null default 'unknown' check(interaction_source in ('pulse','profile','community','home','hudhud','unknown'));
alter table public.ummah_comment_likes add column interaction_source text not null default 'unknown' check(interaction_source in ('pulse','profile','community','home','hudhud','unknown'));
alter table public.ummah_comment_dislikes add column interaction_source text not null default 'unknown' check(interaction_source in ('pulse','profile','community','home','hudhud','unknown'));
alter table public.pulse_post_views add column interaction_source text not null default 'pulse' check(interaction_source in ('pulse','profile','community','home','hudhud','unknown'));
-- Preserve existing RLS policies, grants, unique reaction/view keys and counts.
-- Index the source/date dimensions used for analytics, not additional identity data.
create index if not exists ummah_comments_source_created_idx on public.ummah_post_comments(interaction_source,created_at desc);
create index if not exists ummah_reactions_source_created_idx on public.ummah_post_reactions(interaction_source,created_at desc);
create index if not exists ummah_shares_source_created_idx on public.ummah_post_shares(interaction_source,created_at desc);
