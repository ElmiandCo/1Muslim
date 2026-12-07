-- Private, admin-only synthetic evaluation records. No member transcript data.
create table if not exists public.hudhud_intelligence_runs (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users(id) on delete restrict,
  status text not null default 'running'
    check (status in ('running','paused','stopped','completed','budget_exhausted','failed')),
  scenario_index integer not null default 0 check (scenario_index >= 0),
  scenario_total integer not null default 100 check (scenario_total between 1 and 100),
  budget_limit_usd numeric(10,8) not null check (budget_limit_usd >= 0 and budget_limit_usd <= 5),
  reserved_usd numeric(10,8) not null default 0 check (reserved_usd >= 0),
  consumed_usd numeric(10,8) not null default 0 check (consumed_usd >= 0),
  cost_source text not null default 'exact' check (cost_source in ('exact','reserved_estimate')),
  prompt_tokens bigint not null default 0 check (prompt_tokens >= 0),
  completion_tokens bigint not null default 0 check (completion_tokens >= 0),
  cached_prompt_tokens bigint not null default 0 check (cached_prompt_tokens >= 0),
  cache_write_prompt_tokens bigint not null default 0 check (cache_write_prompt_tokens >= 0),
  external_tool_calls integer not null default 0 check (external_tool_calls >= 0),
  baseline_model text not null,
  candidate_model text,
  baseline_sha text,
  candidate_sha text,
  candidate_fingerprint text not null unique,
  active_claim_token uuid,
  active_claim_reserve_usd numeric(10,8),
  active_claim_expires_at timestamptz,
  error_code text,
  created_at timestamptz not null default now(),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists public.hudhud_intelligence_results (
  id bigint generated always as identity primary key,
  run_id uuid not null references public.hudhud_intelligence_runs(id) on delete cascade,
  scenario_id text not null,
  category text not null check (category in ('conversation','context','islamic','search','navigation','interruptions')),
  variant text not null check (variant in ('baseline','candidate')),
  status text not null check (status in ('complete','error','skipped')),
  expected_intent text not null,
  expected_action text not null,
  actual_presentation text,
  intent_correct boolean,
  action_correct boolean,
  silent_failure boolean not null default false,
  redundant_question boolean,
  religious_accuracy boolean,
  manual_review_required boolean not null default false,
  review_verdict boolean,
  review_note text,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  response_text text,
  model_used text,
  prompt_tokens integer not null default 0 check (prompt_tokens >= 0),
  completion_tokens integer not null default 0 check (completion_tokens >= 0),
  cached_prompt_tokens integer not null default 0 check (cached_prompt_tokens >= 0),
  cache_write_prompt_tokens integer not null default 0 check (cache_write_prompt_tokens >= 0),
  cost_usd numeric(10,8) not null default 0 check (cost_usd >= 0),
  cost_source text not null default 'exact' check (cost_source in ('exact','reserved_estimate','none')),
  latency_ms integer check (latency_ms is null or latency_ms >= 0),
  image_count integer not null default 0 check (image_count >= 0),
  match_count integer not null default 0 check (match_count >= 0),
  verse_key text,
  proposed_correction text,
  created_at timestamptz not null default now(),
  unique (run_id, scenario_id, variant)
);

create index if not exists hudhud_intelligence_runs_created_at_idx
  on public.hudhud_intelligence_runs (created_at desc);
create unique index if not exists hudhud_intelligence_one_active_run_idx
  on public.hudhud_intelligence_runs ((true)) where status in ('running','paused');
create index if not exists hudhud_intelligence_results_run_idx
  on public.hudhud_intelligence_results (run_id, variant, category);

alter table public.hudhud_intelligence_runs enable row level security;
alter table public.hudhud_intelligence_results enable row level security;
revoke all on public.hudhud_intelligence_runs from anon, authenticated;
revoke all on public.hudhud_intelligence_results from anon, authenticated;
grant all on public.hudhud_intelligence_runs to service_role;
grant all on public.hudhud_intelligence_results to service_role;
grant usage, select on sequence public.hudhud_intelligence_results_id_seq to service_role;

create or replace function public.claim_hudhud_intelligence_scenario(
  p_run_id uuid,
  p_claim_token uuid,
  p_reserve_usd numeric
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.hudhud_intelligence_runs%rowtype;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required';
  end if;
  select * into r from public.hudhud_intelligence_runs where id = p_run_id for update;
  if not found then return jsonb_build_object('status','missing'); end if;
  if r.status <> 'running' then return jsonb_build_object('status',r.status,'scenario_index',r.scenario_index); end if;
  if r.active_claim_token is not null then
    if r.active_claim_expires_at > now() then
      return jsonb_build_object('status','busy','scenario_index',r.scenario_index);
    end if;
    update public.hudhud_intelligence_runs set
      reserved_usd=greatest(0,reserved_usd-coalesce(active_claim_reserve_usd,0)),
      active_claim_token=null,active_claim_reserve_usd=null,active_claim_expires_at=null,updated_at=now()
    where id=p_run_id;
    r.reserved_usd := greatest(0,r.reserved_usd-coalesce(r.active_claim_reserve_usd,0));
    r.active_claim_token := null;
    r.active_claim_reserve_usd := null;
    r.active_claim_expires_at := null;
  end if;
  if r.scenario_index >= r.scenario_total then
    update public.hudhud_intelligence_runs set status='completed',finished_at=now(),updated_at=now() where id=p_run_id;
    return jsonb_build_object('status','completed','scenario_index',r.scenario_index);
  end if;
  if p_reserve_usd < 0 or r.consumed_usd + r.reserved_usd + p_reserve_usd > r.budget_limit_usd then
    update public.hudhud_intelligence_runs set status='budget_exhausted',finished_at=now(),error_code='PILOT_BUDGET_RESERVE_EXCEEDED',updated_at=now() where id=p_run_id;
    return jsonb_build_object('status','budget_exhausted','scenario_index',r.scenario_index);
  end if;
  update public.hudhud_intelligence_runs set
    reserved_usd=reserved_usd+p_reserve_usd,
    active_claim_token=p_claim_token,
    active_claim_reserve_usd=p_reserve_usd,
    active_claim_expires_at=now()+interval '3 minutes',
    updated_at=now()
  where id=p_run_id;
  return jsonb_build_object('status','claimed','scenario_index',r.scenario_index,'reserve_usd',p_reserve_usd);
end;
$$;

create or replace function public.finish_hudhud_intelligence_scenario(
  p_run_id uuid,
  p_claim_token uuid,
  p_actual_cost_usd numeric,
  p_prompt_tokens bigint,
  p_completion_tokens bigint,
  p_cached_prompt_tokens bigint,
  p_cache_write_prompt_tokens bigint,
  p_external_tool_calls integer,
  p_cost_source text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.hudhud_intelligence_runs%rowtype;
  next_index integer;
  new_cost numeric(10,8);
  reserve_overrun boolean;
begin
  if auth.role() <> 'service_role' then
    raise exception 'service role required';
  end if;
  select * into r from public.hudhud_intelligence_runs where id=p_run_id for update;
  if not found or r.active_claim_token is distinct from p_claim_token then
    return jsonb_build_object('status','claim_lost');
  end if;
  if p_cost_source not in ('exact','reserved_estimate','none') then
    raise exception 'invalid cost source';
  end if;
  reserve_overrun := greatest(0,p_actual_cost_usd) > coalesce(r.active_claim_reserve_usd,0);
  new_cost := r.consumed_usd + greatest(0,p_actual_cost_usd);
  next_index := r.scenario_index + 1;
  update public.hudhud_intelligence_runs set
    reserved_usd=greatest(0,reserved_usd-coalesce(active_claim_reserve_usd,0)),
    consumed_usd=new_cost,
    prompt_tokens=prompt_tokens+greatest(0,p_prompt_tokens),
    completion_tokens=completion_tokens+greatest(0,p_completion_tokens),
    cached_prompt_tokens=cached_prompt_tokens+greatest(0,p_cached_prompt_tokens),
    cache_write_prompt_tokens=cache_write_prompt_tokens+greatest(0,p_cache_write_prompt_tokens),
    external_tool_calls=external_tool_calls+greatest(0,p_external_tool_calls),
    cost_source=case when p_cost_source='reserved_estimate' or reserve_overrun then 'reserved_estimate' else cost_source end,
    scenario_index=next_index,
    active_claim_token=null,
    active_claim_reserve_usd=null,
    active_claim_expires_at=null,
    status=case
      when new_cost >= budget_limit_usd or reserve_overrun then 'budget_exhausted'
      when next_index >= scenario_total then 'completed'
      else status end,
    error_code=case when reserve_overrun then 'PILOT_RESERVE_UNDERRUN' when new_cost >= budget_limit_usd then 'PILOT_BUDGET_RESERVE_EXCEEDED' else error_code end,
    finished_at=case when new_cost >= budget_limit_usd or reserve_overrun or next_index >= scenario_total then now() else finished_at end,
    updated_at=now()
  where id=p_run_id;
  return jsonb_build_object('status',case when new_cost >= r.budget_limit_usd or reserve_overrun then 'budget_exhausted' when next_index >= r.scenario_total then 'completed' else r.status end,'scenario_index',next_index,'consumed_usd',new_cost);
end;
$$;

revoke all on function public.claim_hudhud_intelligence_scenario(uuid,uuid,numeric) from public, anon, authenticated;
revoke all on function public.finish_hudhud_intelligence_scenario(uuid,uuid,numeric,bigint,bigint,bigint,bigint,integer,text) from public, anon, authenticated;
grant execute on function public.claim_hudhud_intelligence_scenario(uuid,uuid,numeric) to service_role;
grant execute on function public.finish_hudhud_intelligence_scenario(uuid,uuid,numeric,bigint,bigint,bigint,bigint,integer,text) to service_role;

