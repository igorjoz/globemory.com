\set ON_ERROR_STOP on
BEGIN READ ONLY;
SET LOCAL statement_timeout='30s';
SET LOCAL max_parallel_workers_per_gather=0;
SELECT similarity('a','a');SHOW pg_trgm.similarity_threshold;
EXPLAIN (ANALYZE,BUFFERS,TIMING OFF)
SELECT word,(word||'') <-> :'q' AS dist FROM public.place_words
WHERE (word||'') % :'q' AND similarity(word,:'q')>=0.35 ORDER BY dist LIMIT 13;
SELECT string_agg(word,',' ORDER BY d),min(d) FILTER(WHERE n=12)=min(d) FILTER(WHERE n=13) AS tie FROM
(SELECT word,(word||'') <-> :'q' AS d,row_number() over(order by (word||'') <-> :'q') n FROM public.place_words
WHERE (word||'') % :'q' AND similarity(word,:'q')>=0.35 ORDER BY d LIMIT 13) x;
EXPLAIN (ANALYZE,BUFFERS,TIMING OFF)
SELECT word FROM public.place_words ORDER BY word <-> :'q' LIMIT 12;
ROLLBACK;
