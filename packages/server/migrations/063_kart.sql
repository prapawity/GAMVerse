ALTER TABLE app_platform_feature_flags DROP CONSTRAINT IF EXISTS app_platform_feature_flags_feature_key_check;
ALTER TABLE app_platform_feature_flags ADD CONSTRAINT app_platform_feature_flags_feature_key_check
 CHECK (feature_key IN ('map_editing','prop_editing','google_sign_in','office_creation','registration','activity_race','activity_chess','activity_basketball','activity_badminton','activity_pingpong','activity_golf','activity_football','activity_tennis','activity_kart'));
INSERT INTO app_platform_feature_flags(feature_key,enabled) VALUES ('activity_kart',true) ON CONFLICT(feature_key) DO NOTHING;
