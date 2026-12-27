/** Every caller binds the office id as its first SQL parameter. Restored is the original layout's history. */
export const ACTIVE_REVISION_LAYOUT_SQL =
  "(CASE WHEN (SELECT ten_teams FROM app_office_village_states WHERE office_id = $1) THEN 'ten-teams' WHEN (SELECT state FROM app_office_village_states WHERE office_id = $1) = 'village' THEN 'village' ELSE 'original' END)";
