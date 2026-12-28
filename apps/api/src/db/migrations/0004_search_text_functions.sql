-- Accent-insensitive search: "vernyomas" finds "vérnyomás".
CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA public;
--> statement-breakpoint
-- unaccent() itself is only STABLE, because its dictionary could change.
-- Naming the dictionary makes an IMMUTABLE wrapper safe, which generated
-- columns require.
CREATE FUNCTION public.f_unaccent(input text) RETURNS text
  LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
  RETURN public.unaccent('public.unaccent'::regdictionary, input);
