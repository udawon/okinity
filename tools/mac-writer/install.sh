#!/bin/bash
# 원님 맥의 글 다듬는 자리 — 켜기 / 보기 / 끄기
#   bash tools/mac-writer/install.sh          켜기(고친 뒤 다시 켜기도 같다). 맥에 로그인하면 저절로 켜진다
#   bash tools/mac-writer/install.sh status   도는지, 최근 기록 보기
#   bash tools/mac-writer/install.sh remove   끄고 지우기
set -euo pipefail
NAME=com.okinity.writer
DEST="$HOME/Library/Application Support/okinity-writer"
PLIST="$HOME/Library/LaunchAgents/$NAME.plist"
LOG="$HOME/Library/Logs/okinity-writer.log"
AGY="$HOME/.local/bin/agy"
REPO="$(cd "$(dirname "$0")/../.." && pwd)"
ME="gui/$(id -u)"

case "${1:-install}" in
status)
  launchctl print "$ME/$NAME" 2>/dev/null | grep -E '^\s+(state|pid|last exit code) =' || echo "꺼져 있어요"
  tail -n 8 "$LOG" 2>/dev/null || true
  exit ;;
remove)
  launchctl bootout "$ME/$NAME" 2>/dev/null || true
  rm -f "$PLIST" "$DEST/worker.cjs" "$DEST/fence.sb"
  rmdir "$DEST/work" "$DEST" 2>/dev/null || true
  echo "끄고 지웠어요"
  exit ;;
install) ;;
*) echo "install | status | remove"; exit 2 ;;
esac

[ -x "$AGY" ] || { echo "Gemini 도구(agy)가 없어요: $AGY"; exit 1; }
[ -f "$REPO/.env.local" ] || { echo ".env.local 이 없어요: $REPO"; exit 1; }
NODE="$(command -v node)"

# 레포에서 다른 브랜치로 옮겨도 돌게, 한 파일로 묶어 따로 둔다
mkdir -p "$DEST/work"
"$REPO/node_modules/.bin/esbuild" "$REPO/tools/mac-writer/worker.ts" --bundle --platform=node --target=node22 --log-level=error --outfile="$DEST/worker.cjs"
cp "$REPO/tools/mac-writer/fence.sb" "$DEST/fence.sb"

# 울타리가 정말 막는지 — 하나라도 새면 켜지 않는다
fenced() { sandbox-exec -D HOME="$HOME" -D AGY="$AGY" -D WORK="$DEST/work" -f "$1" "${@:2}"; }
OPEN="$(mktemp)"; grep -v 'process-exec' "$DEST/fence.sb" > "$OPEN" # 실행만 풀어 읽기·쓰기를 따로 본다
echo ok > "$DEST/work/check"
leak() { echo "울타리가 새요: $1. 켜지 않았어요."; rm -f "$OPEN" "$DEST/work/check"; exit 1; }
fenced "$DEST/fence.sb" /bin/echo hi >/dev/null 2>&1 && leak "다른 프로그램 실행"
fenced "$OPEN" /bin/cat "$REPO/.env.local" >/dev/null 2>&1 && leak "원님 파일 읽기"
fenced "$OPEN" /bin/cat "$HOME/.gemini/GEMINI.md" >/dev/null 2>&1 && leak "팀 지침 읽기"
fenced "$OPEN" /usr/bin/touch "$HOME/.okinity-fence" >/dev/null 2>&1 && { rm -f "$HOME/.okinity-fence"; leak "원님 폴더에 쓰기"; }
fenced "$OPEN" /bin/cat "$DEST/work/check" >/dev/null 2>&1 || leak "울타리 자체가 돌지 않음"
# 맥 안의 다른 프로그램 — 잠깐 띄운 빈 자리에 밖에서는 닿고 안에서는 못 닿아야 한다
"$NODE" -e 'require("http").createServer((q,r)=>r.end("ok")).listen(9347,"127.0.0.1")' & HERE=$!
sleep 1
/usr/bin/curl -sf -m 3 http://127.0.0.1:9347 >/dev/null || { kill $HERE; leak "접속 시험을 하지 못함"; }
fenced "$OPEN" /usr/bin/curl -sf -m 3 http://127.0.0.1:9347 >/dev/null 2>&1 && { kill $HERE; leak "맥 안의 다른 프로그램 접속"; }
kill $HERE; wait $HERE 2>/dev/null || true
rm -f "$OPEN" "$DEST/work/check"
echo "울타리 확인: 실행·읽기·쓰기·접속 모두 막힘"

cat > "$PLIST" <<XML
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$NAME</string>
  <key>ProgramArguments</key><array><string>$NODE</string><string>$DEST/worker.cjs</string></array>
  <key>EnvironmentVariables</key><dict>
    <key>WRITER_HOME</key><string>$DEST</string>
    <key>WRITER_ENV</key><string>$REPO/.env.local</string>
  </dict>
  <key>WorkingDirectory</key><string>$DEST</string>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>20</integer>
  <key>StandardOutPath</key><string>$LOG</string>
  <key>StandardErrorPath</key><string>$LOG</string>
</dict></plist>
XML
launchctl bootout "$ME/$NAME" 2>/dev/null || true
sleep 1
launchctl bootstrap "$ME" "$PLIST"
sleep 4
"$0" status 2>/dev/null || bash "$0" status
