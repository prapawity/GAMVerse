-- Permanent paired maps are separate from the age-limited map edit history.
CREATE TABLE app_office_village_states (
  office_id uuid PRIMARY KEY REFERENCES app_offices(id) ON DELETE CASCADE,
  state text NOT NULL DEFAULT 'original' CHECK (state IN ('original', 'village', 'restored')),
  transfer_version integer NOT NULL DEFAULT 0 CHECK (transfer_version >= 0),
  shelf jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(shelf) = 'array'),
  updated_by text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE app_office_village_archives (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  office_id uuid NOT NULL REFERENCES app_offices(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('original', 'village')),
  transfer_version integer NOT NULL,
  raw_config jsonb NOT NULL,
  raw_props jsonb NOT NULL,
  shelf jsonb NOT NULL,
  desks jsonb NOT NULL,
  source_metadata jsonb NOT NULL,
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (office_id, transfer_version)
);
CREATE INDEX app_office_village_archive_pair ON app_office_village_archives(office_id, kind, id DESC);
