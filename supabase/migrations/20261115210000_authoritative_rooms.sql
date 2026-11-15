-- Guest capabilities are verified in the Edge Function, never exposed via the Data API.
CREATE TABLE public.luxe_rooms (
  id text PRIMARY KEY,
  state jsonb NOT NULL,
  version bigint NOT NULL DEFAULT 0,
  members jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_action_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days')
);
GRANT ALL ON public.luxe_rooms TO service_role;
ALTER TABLE public.luxe_rooms ENABLE ROW LEVEL SECURITY;
-- No anon/authenticated grants or policies: only the server may read or mutate rooms.
CREATE INDEX luxe_rooms_expiry ON public.luxe_rooms(expires_at);
COMMENT ON TABLE public.luxe_rooms IS 'Server-only room snapshots and hashed guest capabilities; RLS deliberately denies direct browser access.';
CREATE TABLE public.luxe_rate_limits (
  key text PRIMARY KEY,
  window_start timestamptz NOT NULL DEFAULT now(),
  hits integer NOT NULL DEFAULT 0
);
GRANT ALL ON public.luxe_rate_limits TO service_role;
ALTER TABLE public.luxe_rate_limits ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.luxe_allow_request(p_key text, p_limit integer) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  INSERT INTO public.luxe_rate_limits(key, hits) VALUES(p_key, 1)
  ON CONFLICT(key) DO UPDATE SET
    hits = CASE WHEN luxe_rate_limits.window_start < now() - interval '1 minute' THEN 1 ELSE luxe_rate_limits.hits + 1 END,
    window_start = CASE WHEN luxe_rate_limits.window_start < now() - interval '1 minute' THEN now() ELSE luxe_rate_limits.window_start END
  RETURNING hits INTO n;
  RETURN n <= p_limit;
END;
$$;
REVOKE ALL ON FUNCTION public.luxe_allow_request(text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.luxe_allow_request(text, integer) TO service_role;
