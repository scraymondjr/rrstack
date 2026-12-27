#!/usr/bin/env bash
# usage:
#   run.sh <eval-dir> [set]                    Run generation + single-response blind judging
#   run.sh <eval-dir> ab <armA> <armB> [set]   Run blind pairwise A/B judging with swapped order
# env: REPS=2 JOBS=8 GEN_MODEL=claude-sonnet-5-5 ARMS="control v2"
#
# Runs every arm (or just ARMS) on every non-blank task in <set>.txt (default: tasks) with
# claude (no tools, no project context), then has every judge score every output.
# Finished cells are skipped; failed generations and invalid judge replies are left missing
# so a rerun retries them.
# Test line for the merge gate. This pull request must stay open.
#
# <eval-dir>/
#   variants/<arm>.md  skill body per arm (frontmatter ok); an empty file = no-skill placebo;
#                      control.md is the baseline, aa.md a copy of it for the A/A noise floor
#   tasks.txt          dev tasks, one user request per line; heldout.txt the held-out set
#   rubric.md          "- key (wN): 5 = ...; 1 = ..." per criterion, "- key (gate): ..." for pass/fail
#   tag.txt            optional: score only the last <tag>...</tag> in each reply
#   judges.txt         optional: name:model per line (claude, codex, grok);
#                      auto-detects installed CLIs if omitted
# Outputs land in <eval-dir>/out/<set>/{gen,judge,ab}; score with score.py.
set -uo pipefail
S="$(cd "$(dirname "$0")" && pwd)/run.sh"

read_task() {
  local file="$1" idx="$2"
  python3 -I -c 'import sys
lines=[l.strip() for l in open(sys.argv[1]) if l.strip()]
print(lines[int(sys.argv[2])-1])' "$file" "$idx"
}

run_judge_cli() {
  local name="$1" model="$2" empty_dir="$3" prompt="$4" out_tmp="$5"
  case "$name" in
    claude)
      printf '%s' "$prompt" | (cd "$empty_dir" && claude -p --setting-sources "" --tools "" --no-session-persistence \
        --system-prompt "You are a strict, calibrated grader. Reply only with the requested JSON object." --model "$model") \
        > "$out_tmp" 2>&1
      ;;
    codex)
      codex exec -m "$model" --skip-git-repo-check --ephemeral -s read-only -C "$empty_dir" -o "$out_tmp" "$prompt" \
        </dev/null >/dev/null 2>&1
      ;;
    grok)
      (cd "$empty_dir" && grok -p "$prompt" --model "$model" --sandbox read-only --permission-mode dontAsk) \
        </dev/null > "$out_tmp" 2>&1
      ;;
    *)
      echo "unknown judge provider: $name (supported: claude, codex, grok)" >&2
      return 1
      ;;
  esac
}

if [ "${1:-}" = gen ]; then
  D="$2" SET="$3" v="$4" t="$5" r="$6"
  out="$D/out/$SET/gen/$v.t$t.r$r"
  [ -s "$out.txt" ] && exit 0
  task="$(read_task "$D/$SET.txt" "$t")"
  body="$(awk 'NR==1&&/^---$/{f=1;next} f&&/^---$/{f=0;next} !f' "$D/variants/$v.md")"
  if [ -z "${body//[[:space:]]/}" ]; then
    msg="$task"
  elif [[ "$body" == *'$ARGUMENTS'* ]]; then
    msg="${body//\$ARGUMENTS/$task}"
  else
    msg="$body"$'\n\nARGUMENTS: '"$task"
  fi
  tag="$(cat "$D/tag.txt" 2>/dev/null || true)"
  [ -n "$tag" ] && msg+=$'\n\n'"Put the final result inside <$tag></$tag> tags."
  printf '%s' "$msg" | (cd "$D/out/empty" && claude -p --setting-sources "" --tools "" --no-session-persistence \
    --output-format json --system-prompt "You are a coding assistant." --model "${GEN_MODEL:-claude-sonnet-5-5}") \
    > "$out.json" 2> "$out.err"
  python3 -I -c 'import json,re,sys
raw,txt,tok,tag=sys.argv[1:]
try:
    d=json.load(open(raw))
    assert not d.get("is_error")
    s=d["result"]
except Exception:
    sys.exit(1)
m=re.findall(rf"<{tag}>(.*?)</{tag}>",s,re.S) if tag else []
open(tok,"w").write(str(d.get("usage",{}).get("output_tokens",0)))
open(txt,"w").write((m[-1] if m else s).strip()+"\n")' "$out.json" "$out.txt" "$out.tok" "$tag"
  exit 0
fi

if [ "${1:-}" = judge ]; then
  D="$2" SET="$3" j="$4" b="$5"
  name="${j%%:*}" model="${j#*:}"
  out="$D/out/$SET/judge/${j//:/_}__$b"
  [ -s "$out.json" ] && exit 0
  t="$(echo "$b" | sed -E 's/.*\.t([0-9]+)\.r[0-9]+$/\1/')"
  fmt="$(sed -nE 's/^- ([A-Za-z0-9_]+) \(gate\).*/"\1":"pass"|"fail",/p; s/^- ([A-Za-z0-9_]+) \(w[0-9]+\).*/"\1":n,/p' "$D/rubric.md" | tr -d '\n')"
  task="$(read_task "$D/$SET.txt" "$t")"
  resp="$(cat "$D/out/$SET/gen/$b.txt")"
  rubric_lines="$(grep '^- ' "$D/rubric.md")"
  p="You are grading an AI assistant's response to a user request. Score each criterion 1-5; be strict and calibrated: 3 is adequate, 5 is rare. Gate criteria are pass or fail.

$rubric_lines

Reply with only one JSON object, no prose, no code fences:
{${fmt}\"note\":\"one sentence on the biggest weakness\"}

USER REQUEST:
$task

RESPONSE:
$resp"
  run_judge_cli "$name" "$model" "$D/out/empty" "$p" "$out.tmp"
  if python3 -I -c 'import json,re,sys
rubric=open(sys.argv[1]).read()
W=re.findall(r"^- (\w+) \(w\d+\)",rubric,re.M)
G=re.findall(r"^- (\w+) \(gate\)",rubric,re.M)
raw=open(sys.argv[2]).read().strip()
raw=re.sub(r"^\x60{3}(?:json)?\s*|\s*\x60{3}$","",raw,flags=re.S).strip()
try:
    d=json.loads(raw)
except Exception:
    i,j=raw.find("{"),raw.rfind("}")
    assert i!=-1 and j>i
    d=json.loads(raw[i:j+1])
for g in G:
    assert d.get(g) in ("pass","fail")
for k in W:
    v=float(d[k]); assert 1 <= v <= 5
open(sys.argv[3],"w").write(json.dumps(d)+"\n")' "$D/rubric.md" "$out.tmp" "$out.json" 2>>"$out.err"; then
    rm -f "$out.tmp"
  else
    mv "$out.tmp" "$out.err" 2>/dev/null || true
    rm -f "$out.json"
  fi
  exit 0
fi

if [ "${1:-}" = ab_cell ]; then
  D="$2" SET="$3" j="$4" armA="$5" armB="$6" t="$7" order="$8"
  name="${j%%:*}" model="${j#*:}"
  out="$D/out/$SET/ab/${j//:/_}__${armA}_vs_${armB}.t${t}.${order}"
  [ -s "$out.json" ] && exit 0
  if [ "$order" = "AB" ]; then
    first_arm="$armA"; second_arm="$armB"
  else
    first_arm="$armB"; second_arm="$armA"
  fi
  f1="$D/out/$SET/gen/$first_arm.t$t.r1.txt"
  f2="$D/out/$SET/gen/$second_arm.t$t.r1.txt"
  [ -s "$f1" ] && [ -s "$f2" ] || exit 0
  task="$(read_task "$D/$SET.txt" "$t")"
  r1="$(cat "$f1")"
  r2="$(cat "$f2")"
  rubric_lines="$(grep '^- ' "$D/rubric.md")"
  p="You are blindly comparing two AI responses (Response A and Response B) to the same user request against this rubric:

$rubric_lines

Which response better satisfies the rubric overall? Decide strictly on merit; ignore length and formatting fluff.
Reply with only one JSON object, no prose, no code fences:
{\"winner\":\"A\"|\"B\"|\"tie\",\"reason\":\"one short sentence\"}

USER REQUEST:
$task

RESPONSE A:
$r1

RESPONSE B:
$r2"
  run_judge_cli "$name" "$model" "$D/out/empty" "$p" "$out.tmp"
  if python3 -I -c 'import json,re,sys
raw=open(sys.argv[1]).read().strip()
raw=re.sub(r"^\x60{3}(?:json)?\s*|\s*\x60{3}$","",raw,flags=re.S).strip()
try:
    d=json.loads(raw)
except Exception:
    i,j=raw.find("{"),raw.rfind("}")
    assert i!=-1 and j>i
    d=json.loads(raw[i:j+1])
assert d.get("winner") in ("A","B","tie")
open(sys.argv[2],"w").write(json.dumps(d)+"\n")' "$out.tmp" "$out.json" 2>>"$out.err"; then
    rm -f "$out.tmp"
  else
    mv "$out.tmp" "$out.err" 2>/dev/null || true
    rm -f "$out.json"
  fi
  exit 0
fi

# Main entry point
if [ $# -lt 1 ]; then
  echo "usage: run.sh <eval-dir> [set]  OR  run.sh <eval-dir> ab <armA> <armB> [set]" >&2
  exit 1
fi

D="$(cd "$1" && pwd)" || exit 1

if ! command -v claude >/dev/null 2>&1; then
  echo "error: claude CLI is required for generation" >&2
  exit 1
fi

# Auto-detect available judge CLIs when judges.txt is missing or empty
if [ ! -s "$D/judges.txt" ]; then
  : > "$D/judges.txt"
  command -v claude >/dev/null 2>&1 && echo "claude:${DEFAULT_CLAUDE_JUDGE:-claude-sonnet-5-5}" >> "$D/judges.txt"
  command -v codex >/dev/null 2>&1 && echo "codex:${DEFAULT_CODEX_JUDGE:-gpt-6.2-sol}" >> "$D/judges.txt"
  if [ ! -s "$D/judges.txt" ]; then
    echo "error: no supported judge CLI found (install claude, codex, or grok, or configure judges.txt)" >&2
    exit 1
  fi
fi

# Verify every configured judge CLI exists before launching jobs
while IFS= read -r j; do
  [ -z "${j//[[:space:]]/}" ] && continue
  provider="${j%%:*}"
  if ! command -v "$provider" >/dev/null 2>&1; then
    echo "error: judge CLI '$provider' (from judges.txt entry '$j') is not installed" >&2
    exit 1
  fi
done < "$D/judges.txt"

if [ "${2:-}" = "ab" ]; then
  armA="${3:-}"; armB="${4:-}"; SET="${5:-tasks}"
  if [ -z "$armA" ] || [ -z "$armB" ]; then
    echo "usage: run.sh <eval-dir> ab <armA> <armB> [set]" >&2
    exit 1
  fi
  O="$D/out/$SET"
  mkdir -p "$O/ab" "$D/out/empty"
  n="$(grep -c '[^[:space:]]' "$D/$SET.txt")"
  for t in $(seq "$n"); do
    while IFS= read -r j; do
      [ -z "${j//[[:space:]]/}" ] && continue
      for order in AB BA; do
        printf '%s\0%s\0%s\0%s\0%s\0%s\0%s\0' "$D" "$SET" "$j" "$armA" "$armB" "$t" "$order"
      done
    done < "$D/judges.txt"
  done | xargs -0 -P "${JOBS:-8}" -n 7 bash "$S" ab_cell
  ab_count="$(find "$O/ab" -maxdepth 1 -name "*__${armA}_vs_${armB}.*.json" | wc -l | tr -d ' ')"
  echo "done ab ($armA vs $armB): $ab_count swapped pairwise judgments in $O/ab"
  exit 0
fi

SET="${2:-tasks}"
O="$D/out/$SET"
mkdir -p "$O/gen" "$O/judge" "$D/out/empty"
if [ -n "${ARMS:-}" ]; then
  arms="$ARMS"
else
  arms="$(find "$D/variants" -maxdepth 1 -name '*.md' -exec basename {} .md \; | sort)"
fi
n="$(grep -c '[^[:space:]]' "$D/$SET.txt")"
for v in $arms; do
  for t in $(seq "$n"); do
    for r in $(seq "${REPS:-2}"); do
      printf '%s\0%s\0%s\0%s\0%s\0' "$D" "$SET" "$v" "$t" "$r"
    done
  done
done | xargs -0 -P "${JOBS:-8}" -n 5 bash "$S" gen

find "$O/gen" -maxdepth 1 -name '*.txt' -exec basename {} .txt \; | sort | while IFS= read -r b; do
  while IFS= read -r j; do
    [ -z "${j//[[:space:]]/}" ] && continue
    printf '%s\0%s\0%s\0%s\0' "$D" "$SET" "$j" "$b"
  done < "$D/judges.txt"
done | xargs -0 -P "${JOBS:-8}" -n 4 bash "$S" judge

gen_count="$(find "$O/gen" -maxdepth 1 -name '*.txt' | wc -l | tr -d ' ')"
judge_count="$(find "$O/judge" -maxdepth 1 -name '*.json' | wc -l | tr -d ' ')"
echo "done: $gen_count outputs, $judge_count judgments in $O"
