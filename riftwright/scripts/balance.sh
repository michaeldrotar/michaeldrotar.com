#!/bin/sh
# Runs the balance sweep with one process per rig, five at a time.
runs=${1:-2}; shift 2>/dev/null
[ $# -eq 0 ] && set -- "T1 gunner" "T1 brawler" "T1 tinkerer" "T2 paladin" "T2 mage" "T2 necro" "T3 jugger" "T3 siege" "T3 mage" "T4 titan" "T4 lich"
dir=$(mktemp -d); i=10
for r in "$@"; do i=$((i+1)); printf '%s\0%s\0' "$r" "$dir/$i"; done | xargs -0 -n 2 -P 5 sh -c 'npx tsx scripts/balance.ts '"$runs"' "$0" > "$1" 2>&1'
cat "$dir"/*; rm -r "$dir"
