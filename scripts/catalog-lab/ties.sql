BEGIN READ ONLY;
WITH probes AS (
 SELECT DISTINCT q, word,word <-> q distance
 FROM (VALUES ('canaima'),('lazienkz')) sample(q)
 CROSS JOIN LATERAL (
 SELECT word FROM public.place_words ORDER BY word <-> q FETCH FIRST 12 ROWS WITH TIES
 ) candidates
), distances AS (
 SELECT *,max(distance) over (partition by q) cutoff FROM probes
)
SELECT q,cutoff,count(*) filter(where distance=cutoff) tied,
 12-count(*) filter(where distance<cutoff) remaining
 FROM distances GROUP BY q,cutoff;
COMMIT;
