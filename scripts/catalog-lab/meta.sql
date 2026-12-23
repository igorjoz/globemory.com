-- D is a storage-only extension. Keep equivalent logical views for comparison.
CREATE TABLE compact_places AS
 SELECT id,name,region,country_code,longitude,latitude,population,kind,city,
 dense_rank() OVER(ORDER BY context)::int context_id FROM places ORDER BY id;
ALTER TABLE compact_places ADD PRIMARY KEY(id);
CREATE INDEX compact_pt ON compact_places USING gist(point(longitude,latitude));
CREATE TABLE contexts AS SELECT row_number() over(order by context)::int context_id,context
 FROM (SELECT DISTINCT context FROM places) c;
ALTER TABLE contexts ADD PRIMARY KEY(context_id);
CREATE TABLE sparse_names AS SELECT term,place_id,nullif(aliases,'[]') aliases FROM place_names;
ALTER TABLE sparse_names ADD PRIMARY KEY(term,place_id);
CREATE INDEX sparse_id ON sparse_names(place_id);
CREATE TABLE other_sources AS SELECT * FROM place_sources WHERE source <> 'gn:'||place_id;
ALTER TABLE other_sources ADD PRIMARY KEY(source);
CREATE TABLE osm_sources AS
 SELECT split_part(source,':',3)::bigint osm_id,place_id,split_part(source,':',2)::char(1) type
 FROM other_sources WHERE source ~ '^osm:[nwr]:[0-9]+$';
ALTER TABLE osm_sources ADD PRIMARY KEY(osm_id,type);
CREATE TABLE exceptions AS SELECT * FROM other_sources WHERE source !~ '^osm:[nwr]:[0-9]+$';
ALTER TABLE exceptions ADD PRIMARY KEY(source);
