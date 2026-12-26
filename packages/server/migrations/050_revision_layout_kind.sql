ALTER TABLE app_office_revisions ADD COLUMN layout_kind text NOT NULL DEFAULT 'original' CHECK (layout_kind IN ('original', 'village'));
-- Classify any copies made before explicit layout tagging by the first outgoing map boundary.
UPDATE app_office_revisions revisions SET layout_kind = COALESCE(
  (SELECT archives.kind FROM app_office_village_archives archives
    WHERE archives.office_id = revisions.office_id
      AND revisions.version <= CASE WHEN revisions.kind = 'map'
        THEN (archives.source_metadata #>> '{map,config_version}')::integer
        ELSE (archives.source_metadata #>> '{props,config_version}')::integer END
    ORDER BY archives.id LIMIT 1),
  (SELECT CASE WHEN states.state = 'village' THEN 'village' ELSE 'original' END
    FROM app_office_village_states states WHERE states.office_id = revisions.office_id),
  'original');
CREATE INDEX app_office_revision_layout_recent ON app_office_revisions(office_id, layout_kind, kind, id DESC);
