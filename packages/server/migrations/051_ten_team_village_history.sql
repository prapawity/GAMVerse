-- Keep the upgraded village separate from older village drafts and edit history.
ALTER TABLE app_office_village_states ADD COLUMN ten_teams boolean NOT NULL DEFAULT false;
ALTER TABLE app_office_village_archives ADD COLUMN ten_teams boolean NOT NULL DEFAULT false;
ALTER TABLE app_office_revisions DROP CONSTRAINT app_office_revisions_layout_kind_check;
ALTER TABLE app_office_revisions ADD CONSTRAINT app_office_revisions_layout_kind_check CHECK (layout_kind IN ('original', 'village', 'ten-teams'));
