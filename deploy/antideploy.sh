#!/usr/bin/env bash
# Deploy this dashboard to Antideploy. Nothing here holds a secret: values come from a local file
# that is never committed, and Antideploy stores them write-only.
#
#   deploy/antideploy.sh login                     one link to open and approve; writes ~/.antideploy/config.json
#   deploy/antideploy.sh app <name> [subdomain]    create the application, write .antideploy.json
#   deploy/antideploy.sh secrets <file.json>       PUT every value in one call
#   deploy/antideploy.sh deploy [file.json]        tar the tree, push it, keep the archive as last-good
#   deploy/antideploy.sh status <taskId>           steps, warnings, hazards
#   deploy/antideploy.sh rollback                  push last-good.tgz again, unchanged
set -euo pipefail
API=https://antideploy.com/api/v1
ROOT=$(cd "$(dirname "$0")/.." && pwd)
CONFIG=$HOME/.antideploy/config.json

token() { sed -n 's/.*"token"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$CONFIG"; }
app_id() { sed -n 's/.*"applicationId"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' "$ROOT/.antideploy.json"; }

cmd=${1:-help}
case "$cmd" in
  login)
    code=$(curl -fsS -X POST "$API/device/code" -H 'content-type: application/json' \
      -d '{"clientName":"Avantika Central dashboard"}')
    user=$(printf '%s' "$code" | sed -n 's/.*"userCode"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p')
    link=$(printf '%s' "$code" | sed -n 's/.*"verificationUriComplete"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p')
    dev=$(printf '%s' "$code" | sed -n 's/.*"deviceCode"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p')
    every=$(printf '%s' "$code" | sed -n 's/.*"interval"[[:space:]]*:[[:space:]]*\([0-9]*\).*/\1/p')
    printf 'Open %s\nConfirm the code reads %s, then click Approve.\n' "$link" "$user"
    while :; do
      sleep "${every:-5}"
      out=$(curl -sS -X POST "$API/device/token" -H 'content-type: application/json' -d "{\"deviceCode\":\"$dev\"}")
      case "$out" in
        *authorization_pending*) printf '.' ;;
        *access_denied*) echo; echo 'Refused. Nothing was created.'; exit 1 ;;
        *expired_token*) echo; echo 'The code expired. Run login again.'; exit 1 ;;
        *'"token"'*)
          mkdir -p "$HOME/.antideploy"; umask 077
          printf '{"token":"%s"}\n' "$(printf '%s' "$out" | sed -n 's/.*"token"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p')" > "$CONFIG"
          echo; echo "Connected to $(printf '%s' "$out" | sed -n 's/.*"label"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p')"; exit 0 ;;
        *) echo; echo "$out"; exit 1 ;;
      esac
    done
    ;;
  app)
    name=${2:?usage: app <name> [subdomain]}; sub=${3:-}
    body=$(printf '{"name":"%s"%s}' "$name" "${sub:+, \"subdomain\": \"$sub\"}")
    out=$(curl -fsS -X POST "$API/applications" -H "Authorization: Bearer $(token)" -H 'content-type: application/json' -d "$body")
    printf '%s\n' "$out"
    printf '{"applicationId":"%s"}\n' "$(printf '%s' "$out" | sed -n 's/.*"applicationId"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p')" > "$ROOT/.antideploy.json"
    ;;
  secrets)
    file=${2:?usage: secrets <file.json>}
    # JSON, so a service-account key keeps its newlines. Names come back, values never do.
    curl -fsS -X PUT "$API/secrets?applicationId=$(app_id)" -H "Authorization: Bearer $(token)" \
      -H 'content-type: application/json' \
      -d "$(python3 -c 'import json,sys; print(json.dumps({"env": json.load(open(sys.argv[1]))}))' "$file")"
    echo
    ;;
  deploy)
    file=${2:-}
    arch=$ROOT/deploy/last-good.tgz
    tar czf "$arch" -C "$ROOT" --exclude=.git --exclude=node_modules --exclude=deploy/last-good.tgz .
    if [ -n "$file" ]; then
      envfield=$(python3 -c 'import json,sys; print("\n".join(f"{k}={v}" for k,v in json.load(open(sys.argv[1])).items()))' "$file")
      curl -fsS -X POST "$API/deploy" -H "Authorization: Bearer $(token)" -F "archive=@$arch" -F "env=$envfield"
    else
      curl -fsS -X POST "$API/deploy" -H "Authorization: Bearer $(token)" -F "archive=@$arch"
    fi
    echo
    ;;
  status)
    curl -fsS "$API/deployments/${2:?usage: status <taskId>}" -H "Authorization: Bearer $(token)"; echo ;;
  rollback)
    # There is no earlier deploy of this app to go back to, so the rollback is the archive we last
    # pushed, sent again as-is. If that one is the broken one, delete the application instead.
    curl -fsS -X POST "$API/deploy" -H "Authorization: Bearer $(token)" -F "archive=@$ROOT/deploy/last-good.tgz"; echo ;;
  *) sed -n '2,12p' "$0" ;;
esac
