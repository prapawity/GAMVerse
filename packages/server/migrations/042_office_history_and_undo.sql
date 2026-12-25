-- Deleting an office only hides it (archived_at). purge_after is set by that delete, so offices that were
-- archived by hand (purge_after is empty) are never removed by the clean-up.
ALTER TABLE app_offices ADD COLUMN purge_after timestamptz;
CREATE INDEX app_offices_purge ON app_offices(purge_after) WHERE purge_after IS NOT NULL;

-- What the furniture or the map looked like before somebody changed it.
CREATE TABLE app_office_revisions (
  id bigserial PRIMARY KEY,
  office_id uuid NOT NULL REFERENCES app_offices(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('props', 'map')),
  version integer NOT NULL,
  content jsonb NOT NULL,
  item_count integer NOT NULL,
  replaced_by text NOT NULL,
  replaced_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX app_office_revisions_recent ON app_office_revisions(office_id, kind, id DESC);
