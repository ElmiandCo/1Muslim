SET LOCAL lock_timeout='5s';
-- Additive schema migration; apply through the reviewed Supabase migration
-- workflow before deploying the new API. Existing reserve/refund RPCs remain
-- intact, and no existing account or guest usage is reset or reassigned.

ALTER TABLE public.discover_hudhud_usage
 DROP CONSTRAINT IF EXISTS discover_hudhud_usage_turns_used_check;
ALTER TABLE public.discover_hudhud_usage
 ADD CONSTRAINT discover_hudhud_usage_turns_used_check
 CHECK (turns_used >= 0 AND turns_used <= 150);

CREATE OR REPLACE FUNCTION public.reserve_hudhud_tier_turn(p_key text,p_limit integer)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path=''
AS $$
DECLARE v_turns integer;
BEGIN
 IF p_key IS NULL OR p_limit IS NULL OR NOT (
  (p_key ~ '^guest:[0-9a-f]{64}$' AND p_limit=10)
  OR (p_key ~ '^user:[0-9a-fA-F-]{36}$' AND p_limit IN (50,150))
 ) THEN
  RAISE EXCEPTION 'Invalid HudHud tier reservation';
 END IF;
 -- The server passes the verified account tier; additionally require the
 -- existing authoritative entitlement before accepting the 150 cap.
 IF p_limit=150 AND NOT EXISTS (
  SELECT 1 FROM public.membership_access
   WHERE user_id=substring(p_key FROM 6)::uuid AND security_access IS TRUE
 ) THEN
  RAISE EXCEPTION 'Security Access entitlement not verified';
 END IF;
 INSERT INTO public.discover_hudhud_usage(usage_key,turns_used)
 VALUES(p_key,1)
 ON CONFLICT(usage_key) DO UPDATE
 SET turns_used=public.discover_hudhud_usage.turns_used+1,updated_at=now()
 WHERE public.discover_hudhud_usage.turns_used<p_limit
 RETURNING turns_used INTO v_turns;
 RETURN v_turns;
END $$;
REVOKE ALL ON FUNCTION public.reserve_hudhud_tier_turn(text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_hudhud_tier_turn(text,integer) TO service_role;

