#!/bin/bash
# join/speed.sh <page>: Lighthouse's defaults (mobile, simulated throttling), main and the branch by turns, three times each.
set -euo pipefail
node join/serve.mjs built/main 8301 & node join/serve.mjs built/pr 8302 &
trap 'kill $(jobs -p)' EXIT
for port in 8301 8302; do curl -sS -o /dev/null --retry 20 --retry-connrefused --retry-delay 1 "http://127.0.0.1:$port/"; done
mkdir -p reports
echo "image ${ImageVersion:-?}, $(google-chrome --version), lighthouse $(tools/node_modules/.bin/lighthouse --version)"
printf 'page\tbuild\trun\tperformance\tlcp_ms\tcls\ttbt_ms\taccessibility\tseo\tbest_practices\tcpu\n'
for run in 1 2 3; do
  for side in main:8301 pr:8302; do
    report="reports/$(tr -c 'a-z0-9\n' - <<< "$1")-${side%:*}-$run.json"
    tools/node_modules/.bin/lighthouse "http://127.0.0.1:${side#*:}$1" --quiet --chrome-flags=--headless=new --output=json --output-path="$report"
    jq -r --arg page "$1" --arg side "${side%:*}" --arg run "$run" 'def score: .score * 100 | round;
      [$page, $side, $run, (.categories.performance | score), (.audits["largest-contentful-paint"].numericValue | round),
       (.audits["cumulative-layout-shift"].numericValue * 1000 | round / 1000), (.audits["total-blocking-time"].numericValue | round),
       (.categories.accessibility | score), (.categories.seo | score), (.categories["best-practices"] | score), .environment.benchmarkIndex] | @tsv' "$report" | tee -a reports/runs.tsv
  done
done
jq -rRs '[split("\n")[] | select(. != "") | split("\t")] | group_by(.[1])[] | [.[0][0], .[0][1], "median"] + (transpose[3:] | map(map(tonumber) | sort | .[1])) | @tsv' reports/runs.tsv
