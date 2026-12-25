-- A desk that gets or loses its owner raises desks_version and no longer config_version. Before, a colleague who took a
-- desk made it impossible to save a map that somebody else was editing.
ALTER TABLE app_office_map_layouts ADD COLUMN desks_version integer NOT NULL DEFAULT 0;

-- Unsaved work of somebody whose map was changed by another person first. It stands in the list of earlier versions,
-- and the rules that thin out that list do not count it.
ALTER TABLE app_office_revisions ADD COLUMN set_aside boolean NOT NULL DEFAULT false;
