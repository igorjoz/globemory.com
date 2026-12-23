BEGIN READ ONLY;
SET LOCAL max_parallel_workers_per_gather=0;
SELECT format('SELECT %L,count(*), sum(hashtextextended(to_jsonb(t)::text,0)),sum(hashtextextended(to_jsonb(t)::text,42)) FROM public.%I t',n,n)
FROM unnest(array['places','place_names','place_sources','place_tokens','place_words']) n \gexec
COMMIT;
