#!/usr/bin/env bash
# Runs ON THE SERVER (Namecheap cPanel), started by the GitHub "Deploy" workflow.
#
#   deploy.sh deploy   <bundle.tar.gz> <commit>   put a new version live
#   deploy.sh rollback [snapshot-name]            put the previous version back
#   deploy.sh list                                show saved versions and backups
#
# What it never touches: node_modules, .env*, data/, tmp/, the DATA_DIR folder
# (database, guest photos, cards). It only reads the database to copy it.
set -euo pipefail

APP_DIR="${APP_DIR:-$HOME/nyoto}"
BASE="${DEPLOY_BASE:-$HOME/nyoto-deploy}"
NODEVENV="${NODEVENV:-$HOME/nodevenv/nyoto/22/bin/activate}"
KEEP_SNAPSHOTS="${KEEP_SNAPSHOTS:-3}"
KEEP_BACKUPS="${KEEP_BACKUPS:-30}"

SNAPSHOTS="$BASE/snapshots"
BACKUPS="$BASE/db-backups"
INCOMING="$BASE/incoming"
LOG="$BASE/deploy.log"
STAMP="$(date +%Y%m%d-%H%M%S)"

# Paths the code sync must never create, change or delete in APP_DIR.
SYNC_FILTER=(
  --filter='- /node_modules'
  --filter='- /.env*'
  --filter='- /data/'
  --filter='- /data-rel/'
  --filter='- /tmp/'
  --filter='- /uploads/'
  --filter='- /.htaccess'
  --filter='- /*.log'
  --filter='- /.git/'
  --filter='- /.next/'
  --filter='P /*'      # never delete anything at the top level of the app folder
)

say()  { echo "[$(date +%H:%M:%S)] $*" | tee -a "$LOG"; }
fail() { say "STOPPED: $*"; exit 1; }

mkdir -p "$SNAPSHOTS" "$BACKUPS" "$INCOMING"

# One deploy at a time.
LOCKDIR="$BASE/.lock"
for _ in $(seq 1 60); do mkdir "$LOCKDIR" 2>/dev/null && break; sleep 5; done
[ -d "$LOCKDIR" ] || fail "another deploy is still running"
trap 'rm -rf "$LOCKDIR"' EXIT

env_value() { # read KEY=value from .env.local (last one wins), without quotes
  grep -E "^$1=" "$APP_DIR/.env.local" 2>/dev/null | tail -1 | cut -d= -f2- | sed -e 's/^["'\'']//' -e 's/["'\'']$//' || true
}

activate_node() {
  [ -f "$NODEVENV" ] || fail "cannot find $NODEVENV (check the Node.js App page in cPanel)"
  # shellcheck disable=SC1090
  set +u; source "$NODEVENV"; set -u
}

backup_database() {
  local data_dir db out
  data_dir="$(env_value DATA_DIR)"; data_dir="${data_dir:-./data}"
  case "$data_dir" in /*) ;; *) data_dir="$APP_DIR/$data_dir" ;; esac
  db="$data_dir/nyoto.db"; [ -f "$db" ] || db="$data_dir/nimantran.db"
  if [ ! -f "$db" ]; then say "No database found in $data_dir yet, nothing to back up."; return; fi
  out="$BACKUPS/nyoto-$STAMP-$1.db"
  # VACUUM INTO makes a clean, consistent copy even while the app is running.
  node -e '
    const { DatabaseSync } = require("node:sqlite");
    const [src, dst] = process.argv.slice(1);
    const db = new DatabaseSync(src);
    db.exec("PRAGMA busy_timeout = 15000");
    db.exec("VACUUM INTO " + "\x27" + dst.replace(/\x27/g, "\x27\x27") + "\x27");
    db.close();
    const copy = new DatabaseSync(dst);
    const ok = copy.prepare("PRAGMA quick_check").get();
    copy.close();
    if (Object.values(ok)[0] !== "ok") { console.error("backup check failed"); process.exit(1); }
  ' "$db" "$out" 2>"$BASE/.backup-err" || { cat "$BASE/.backup-err" >>"$LOG"; rm -f "$out"; }
  [ -s "$out" ] || fail "database backup did not work, nothing was changed (details in $LOG)"
  gzip -f "$out"
  say "Database backed up: $out.gz ($(du -h "$out.gz" | cut -f1))"
  ls -1t "$BACKUPS"/nyoto-*.db.gz 2>/dev/null | tail -n +$((KEEP_BACKUPS + 1)) | xargs -r rm -f
}

snapshot_live() { # copy the code that is live now, so it can be put back
  local dest="$SNAPSHOTS/$STAMP-$1"
  mkdir -p "$dest"
  rsync -a --exclude='/node_modules' --exclude='/.env*' --exclude='/data/' --exclude='/data-rel/' \
    --exclude='/tmp/' --exclude='/uploads/' --exclude='/*.log' --exclude='/.git/' --exclude='/.next/cache/' \
    --exclude='/*.zip' "$APP_DIR/" "$dest/"
  say "Saved the current version as $(basename "$dest")"
  ls -1dt "$SNAPSHOTS"/*/ 2>/dev/null | tail -n +$((KEEP_SNAPSHOTS + 1)) | xargs -r rm -rf
  echo "$dest"
}

install_packages_if_changed() { # $1 = folder with the new package.json and package-lock.json
  if cmp -s "$1/package-lock.json" "$APP_DIR/package-lock.json" && cmp -s "$1/package.json" "$APP_DIR/package.json"; then
    say "Packages unchanged, skipping npm install."
    return
  fi
  say "Packages changed, running npm install..."
  cp "$1/package.json" "$1/package-lock.json" "$APP_DIR/"
  ( cd "$APP_DIR" && npm install --omit=dev --no-audit --no-fund ) >>"$LOG" 2>&1
}

put_code_live() { # $1 = folder holding the version to put live
  local src="$1"
  rsync -a --delete "${SYNC_FILTER[@]}" "$src/" "$APP_DIR/"
  # Swap the build folder in one quick step.
  rm -rf "$APP_DIR/.next.new" "$APP_DIR/.next.old"
  rsync -a --exclude='/cache/' "$src/.next/" "$APP_DIR/.next.new/"
  [ -d "$APP_DIR/.next" ] && mv "$APP_DIR/.next" "$APP_DIR/.next.old"
  mv "$APP_DIR/.next.new" "$APP_DIR/.next"
  rm -rf "$APP_DIR/.next.old"
}

restart_app() {
  mkdir -p "$APP_DIR/tmp"
  touch "$APP_DIR/tmp/restart.txt"
  if command -v cloudlinux-selector >/dev/null 2>&1; then
    cloudlinux-selector restart --json --interpreter nodejs --app-root "${APP_DIR#"$HOME"/}" >>"$LOG" 2>&1 || true
  fi
  say "App restarted."
}

site_is_up() {
  local url code
  url="$(env_value APP_URL)"; url="${url:-https://nyoto.clickurtrip.in}"
  for i in $(seq 1 "${HEALTH_TRIES:-24}"); do
    code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$url/login" || true)"
    if [ "$code" = "200" ]; then say "Site is up ($url/login answered 200)."; return 0; fi
    say "Waiting for the site... (try $i, got ${code:-no answer})"
    sleep 5
  done
  return 1
}

restore_from() { # $1 = snapshot folder
  install_packages_if_changed "$1" || say "npm install had a problem during roll back, see $LOG"
  put_code_live "$1"
  [ -f "$1/.deployed-commit" ] || rm -f "$APP_DIR/.deployed-commit"
  restart_app
}

cmd_deploy() {
  local bundle="$1" commit="${2:-unknown}" short rel snap
  short="${commit:0:7}"
  [ -f "$bundle" ] || fail "bundle $bundle not found"
  [ -d "$APP_DIR" ] || fail "app folder $APP_DIR not found"
  [ -f "$APP_DIR/.env.local" ] || fail "$APP_DIR/.env.local not found, refusing to deploy"
  command -v rsync >/dev/null || fail "rsync is not installed on the server"
  activate_node

  say "=== Deploying $short ==="
  rel="$INCOMING/$short"
  rm -rf "$rel"; mkdir -p "$rel"
  tar -xzf "$bundle" -C "$rel"
  [ -f "$rel/.next/BUILD_ID" ] || fail "the bundle has no build in it, nothing was changed"

  backup_database "before-$short"
  snap="$(snapshot_live "before-$short" | tail -1)"

  if ! install_packages_if_changed "$rel"; then
    say "npm install failed, putting the old package list back."
    cp "$snap/package.json" "$snap/package-lock.json" "$APP_DIR/"
    ( cd "$APP_DIR" && npm install --omit=dev --no-audit --no-fund ) >>"$LOG" 2>&1 || true
    fail "npm install failed. The live site was not changed."
  fi

  put_code_live "$rel"
  echo "$commit" > "$APP_DIR/.deployed-commit"
  restart_app

  if site_is_up; then
    rm -rf "$rel" "$bundle"
    echo "$STAMP $commit ok" >> "$BASE/history"
    say "=== Done: $short is live ==="
  else
    say "Site did not come up. Putting the previous version back automatically..."
    restore_from "$snap"
    echo "$STAMP $commit rolled-back" >> "$BASE/history"
    if site_is_up; then fail "new version failed, the previous version is live again"; fi
    fail "new version failed AND the previous version did not come up. Check cPanel > Setup Node.js App."
  fi
}

cmd_rollback() {
  local name="${1:-}" snap
  activate_node
  if [ -n "$name" ]; then snap="$SNAPSHOTS/$name"; else snap="$(ls -1dt "$SNAPSHOTS"/*/ 2>/dev/null | head -1)"; snap="${snap%/}"; fi
  [ -n "$snap" ] && [ -d "$snap" ] || fail "no saved version found (${name:-latest})"
  say "=== Rolling back to $(basename "$snap") ==="
  backup_database "before-rollback"
  restore_from "$snap"
  echo "$STAMP rollback-to $(basename "$snap")" >> "$BASE/history"
  site_is_up || fail "site did not come up after roll back. Check cPanel > Setup Node.js App."
  say "=== Roll back done ==="
}

cmd_list() {
  echo "Saved versions (newest first):"; ls -1t "$SNAPSHOTS" 2>/dev/null || true
  echo; echo "Database backups (newest first):"; ls -1t "$BACKUPS" 2>/dev/null | head -10 || true
  echo; echo "Recent deploys:"; tail -10 "$BASE/history" 2>/dev/null || true
}

case "${1:-}" in
  deploy)   shift; cmd_deploy "$@" ;;
  rollback) shift; cmd_rollback "$@" ;;
  list)     cmd_list ;;
  *) echo "usage: $0 deploy <bundle.tar.gz> <commit> | rollback [snapshot] | list"; exit 2 ;;
esac
