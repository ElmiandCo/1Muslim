-- Raise each visitor/member's lifetime HudHud response allowance from 50 to 100.
-- Preserve turns_used: a visitor with 50 completed turns gains 50 more, not a reset.
-- The existing usage keys and atomic reservation semantics stay unchanged.
-- No browser role may execute this privileged reservation function.
ALTER TABLE public.discover_hudhud_usage
 DROP CONSTRAINT IF EXISTS discover_hudhud_usage_turns_used_check;

ALTER TABLE public.discover_hudhud_usage
 ADD CONSTRAINT discover_hudhud_usage_turns_used_check
 CHECK (turns_used >= 0 AND turns_used <= 100);

CREATE OR REPLACE FUNCTION public.reserve_hudhud_v2_turn(p_key text)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_turns integer;
BEGIN
 IF p_key IS NULL OR length(p_key) NOT BETWEEN 4 AND 180 THEN
  RAISE EXCEPTION 'Invalid HudHud usage key';
 END IF;
 INSERT INTO public.discover_hudhud_usage(usage_key,turns_used)
 VALUES(p_key,1)
 ON CONFLICT(usage_key) DO UPDATE
   SET turns_used=public.discover_hudhud_usage.turns_used+1,updated_at=now()
   WHERE public.discover_hudhud_usage.turns_used < 100
 RETURNING turns_used INTO v_turns;
 RETURN v_turns;
END $$;
REVOKE ALL ON FUNCTION public.reserve_hudhud_v2_turn(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_hudhud_v2_turn(text) TO service_role;
