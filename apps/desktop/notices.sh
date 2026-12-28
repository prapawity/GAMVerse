#!/bin/bash
# Record the actual normal dependencies for all bundled slices. No registry access.
set -euo pipefail
shopt -s nullglob nocaseglob
notices="$2/ThirdPartyNotices.txt"
templates=("$CARGO_HOME"/registry/src/index.crates.io-*/tauri-2.12.5/LICENSE-MIT)
mit=${templates[0]}
echo 'GAMVerse desktop third-party software' > "$notices"
while IFS='|' read -r package license; do
  crate=${package/ v/-}
  dirs=("$CARGO_HOME"/registry/src/index.crates.io-*/"$crate")
  dir=${dirs[0]:?"Missing crate source: $crate"}
  printf '\n==== %s (%s) ====\n' "$package" "$license" >> "$notices"
  files=("$dir"/license* "$dir"/licence* "$dir"/notice* "$dir"/copying* "$dir"/copyright* "$dir"/unlicense*)
  if (( ${#files[@]} )); then
    for file in "${files[@]}"; do
      printf '\n%s\n' "${file##*/}" >> "$notices"
      cat "$file" >> "$notices"
    done
  else
    # The objc2 workspace's license file isn't in its published crate archives.
    case "$crate" in
      objc2-*|block2-*|dispatch2-*)
        printf '%s\n' 'https://github.com/madsmtm/objc2/blob/main/LICENSE.md' \
          'MIT License' 'Copyright (c) Mads Marquart and the objc2 contributors' >> "$notices"
        sed -n '/^Permission is hereby granted/,$p' "$mit" >> "$notices" ;;
      *) echo "No license text for $crate" >&2; exit 1 ;;
    esac
  fi
  if [[ "$license" == "MPL-2.0" ]]; then
    printf 'Unmodified source is included in %s.tar.gz\n' "$crate" >> "$notices"
    tar -czf "$2/$crate.tar.gz" -C "${dir%/*}" "$crate"
  fi
done < "$1"
