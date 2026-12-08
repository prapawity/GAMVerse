-- Add Attack on Titan presets while preserving existing character selections.
ALTER TABLE app_users DROP CONSTRAINT IF EXISTS app_users_character_id_allowed;
ALTER TABLE app_users
  ADD CONSTRAINT app_users_character_id_allowed
  CHECK (
    character_id IS NULL OR character_id IN (
      'character-female-a', 'character-female-b', 'character-female-c',
      'character-female-d', 'character-female-e', 'character-female-f',
      'character-male-a', 'character-male-b', 'character-male-c',
      'character-male-d', 'character-male-e', 'character-male-f',
      'character-blocky-a', 'character-blocky-b', 'character-blocky-c',
      'character-blocky-d', 'character-blocky-e', 'character-blocky-f',
      'character-blocky-g', 'character-blocky-h', 'character-blocky-i',
      'character-blocky-j', 'character-blocky-k', 'character-blocky-l',
      'character-blocky-m', 'character-blocky-n', 'character-blocky-o',
      'character-blocky-p', 'character-blocky-q', 'character-blocky-r',
      'character-zombie-matt', 'character-pm-jimmy', 'character-pm-old-moustache',
      'character-pm-cappy', 'character-pm-observer', 'character-pm-hugo',
      'character-pm-chill', 'character-pm-retroman', 'character-pm-kate',
      'character-pm-mafiossini', 'character-pm-david', 'character-pm-samuela',
      'character-pm-jennifer', 'character-pm-erika', 'character-pm-lydia',
      'character-pm-olivia', 'character-pm-rose', 'character-pm-shiro',
      'character-pm-kyle', 'character-pm-robert', 'character-pm-lilbro',
      'character-pm-mikel', 'character-pm-baldman', 'character-kaykit-barbarian',
      'character-kaykit-knight', 'character-kaykit-mage', 'character-kaykit-ranger',
      'character-kaykit-rogue', 'character-kaykit-rogue-hooded', 'character-hero-kaze',
      'character-hero-ren', 'character-hero-sora', 'character-hero-rocco',
      'character-hero-yami', 'character-hero-gou',
      'character-anime-zoro', 'character-anime-sasuke', 'character-anime-sukuna', 'character-anime-rukia',
      'character-anime-tanjiro', 'character-anime-nezuko', 'character-anime-saitama', 'character-anime-genos',
      'character-anime-goku', 'character-anime-vegeta',
      'character-anime-nami', 'character-anime-sanji', 'character-anime-robin', 'character-anime-usopp',
      'character-anime-chopper', 'character-anime-franky', 'character-anime-brook', 'character-anime-jinbe',
      'character-anime-sakura', 'character-anime-kakashi', 'character-anime-hinata', 'character-anime-itachi',
      'character-anime-gaara', 'character-anime-minato', 'character-anime-jiraiya', 'character-anime-rock-lee',
      'character-anime-yuji', 'character-anime-megumi', 'character-anime-nobara', 'character-anime-yuta',
      'character-anime-maki', 'character-anime-nanami', 'character-anime-toji', 'character-anime-mahito',
      'character-anime-byakuya', 'character-anime-renji', 'character-anime-toshiro', 'character-anime-kenpachi',
      'character-anime-uryu', 'character-anime-orihime', 'character-anime-aizen', 'character-anime-yoruichi',
      'character-anime-zenitsu', 'character-anime-inosuke', 'character-anime-rengoku', 'character-anime-giyu',
      'character-anime-shinobu', 'character-anime-mitsuri', 'character-anime-tengen', 'character-anime-muichiro',
      'character-anime-tatsumaki', 'character-anime-fubuki', 'character-anime-king', 'character-anime-garou',
      'character-anime-mumen-rider', 'character-anime-speed-o-sound-sonic', 'character-anime-bang', 'character-anime-atomic-samurai',
      'character-anime-gohan', 'character-anime-piccolo', 'character-anime-krillin', 'character-anime-trunks',
      'character-anime-bulma', 'character-anime-frieza', 'character-anime-android-18', 'character-anime-cell',
      'character-aot-eren', 'character-aot-mikasa', 'character-aot-armin', 'character-aot-levi', 'character-aot-erwin', 'character-aot-hange',
      'character-aot-attack-titan', 'character-aot-colossal-titan', 'character-aot-armored-titan', 'character-aot-female-titan'
    )
  );
