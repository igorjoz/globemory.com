-- Keep each owner's dated and undated visits when retiring regional codes.
DO $$
DECLARE
  old_code text;
  new_code text;
BEGIN
  FOR old_code, new_code IN VALUES ('CYN', 'CYP'), ('SOL', 'SOM') LOOP
    INSERT INTO visited_countries (user_id, country_code, years, year)
    SELECT region.user_id, new_code, merged.years, merged.years[cardinality(merged.years)]
    FROM visited_countries region
    LEFT JOIN visited_countries parent
      ON parent.user_id = region.user_id AND parent.country_code = new_code
    CROSS JOIN LATERAL (
      SELECT ARRAY(
        SELECT DISTINCT y FROM unnest(region.years || parent.years) AS y ORDER BY y
      ) AS years
    ) merged
    WHERE region.country_code = old_code
    ON CONFLICT (user_id, country_code) DO UPDATE
      SET years = excluded.years, year = excluded.year, version = gen_random_uuid();

    UPDATE trip_stops SET country_code = new_code WHERE country_code = old_code;
    DELETE FROM visited_countries WHERE country_code = old_code;
    DELETE FROM countries WHERE code = old_code;
  END LOOP;
END $$;
