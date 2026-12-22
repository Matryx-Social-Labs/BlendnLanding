#!/usr/bin/env bash
# main against the branch, byte for byte. A green run means no difference; the control shows that one would be seen.
set -uo pipefail
failed=0

compare() { # label, main's folder, the branch's folder
  echo
  if diff -r "$2" "$3" > "out/$1.diff"; then
    echo "$1: IDENTICAL, $(find "$2" -type f | wc -l) files, byte for byte"
    rm "out/$1.diff"
  else
    echo "$1: DIFFERENT"
    diff -rq "$2" "$3"
    failed=1
  fi
}

compare "build" built/dist/main built/dist/pr
if [ "$failed" = 1 ]; then
  rules() { cat "$1"/assets/index-*.css | sed 's/}/}\n/g'; }
  echo "Stylesheet rules that differ:"
  diff <(rules built/dist/main) <(rules built/dist/pr)
  mkdir -p out/assets && cp -r built/dist/main/assets out/assets/main && cp -r built/dist/pr/assets out/assets/pr
fi
compare "pages behind a link" built/shared/main built/shared/pr

echo
echo "Build noise: no rule was needed and none is applied. $(find built/dist/main -type f | grep -cE -- '-[A-Za-z0-9_-]{8}\.(js|css)$') files carry a content hash in their name,"
echo "so a changed script or style would show as a changed name in every page. The commit stamp (/version.txt) is written by the deploy job, not the build."

echo
echo "What was in the comparison, on the branch's side (file, meta tags, structured-data blocks, App Store banners):"
find built/dist/pr built/shared/pr -name '*.html' | sort | while read -r file; do
  printf '  %-52s %3d %2d %2d\n' "${file#built/}" "$(grep -o '<meta ' "$file" | wc -l)" "$(grep -o 'application/ld+json' "$file" | wc -l)" "$(grep -o 'apple-itunes-app' "$file" | wc -l)"
done
for file in sitemap.xml robots.txt llms.txt; do
  test -s "built/dist/pr/$file" && echo "  dist/pr/$file, $(wc -c < "built/dist/pr/$file") bytes" || { echo "  dist/pr/$file is MISSING"; failed=1; }
done

echo
if grep -rlE 'apple-itunes-app' built/dist/pr --include='*.html' || grep -rl 'apple-itunes-app' built/shared/pr; then
  echo "App Store banner: FOUND in the files above"; failed=1
else
  echo "App Store banner: on no page, with today's configuration"
fi

echo
for width in 390 1440; do
  if cmp -s "out/hero-main-$width.png" "out/hero-pr-$width.png"; then
    echo "hero at $width: the two shots are the same file, $(sha256sum "out/hero-main-$width.png" | cut -c1-16)"
  else
    echo "hero at $width: the two shots DIFFER"; failed=1
  fi
  cmp -s "out/hero-main-$width.png" "out/hero-main-again-$width.png" && echo "  noise: main shot twice gives the same file" || echo "  noise: main shot twice gives two different files, so a shot cannot prove anything here"
done

echo
if diff -rq built/dist/main built/dist/hero-a > /dev/null; then
  echo "Control: main and hero A came out identical, so this comparison proves nothing"; failed=1
else
  echo "Control: main and hero A differ, as they must, in $(diff -rq built/dist/main built/dist/hero-a | wc -l) places"
fi
exit "$failed"
