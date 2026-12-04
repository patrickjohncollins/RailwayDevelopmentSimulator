#!/usr/bin/env bash
# Deletes old release prefixes from the R2 bucket (WEB-027): each region keeps its newest two releases,
# and the served releases (WEB-029) and the one just uploaded are never deleted. Prints each deleted prefix.
# Usage: prune-r2.sh <served prefixes, comma separated> <uploaded prefix>
# Needs R2_ACCOUNT_ID, R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY; R2_BUCKET defaults to rds-data.
set -euo pipefail
SERVED="$1"; UPLOADED="$2"
: "${R2_ACCOUNT_ID:?R2_ACCOUNT_ID is not set}" "${R2_ACCESS_KEY_ID:?}" "${R2_SECRET_ACCESS_KEY:?}"
export AWS_ACCESS_KEY_ID="$R2_ACCESS_KEY_ID" AWS_SECRET_ACCESS_KEY="$R2_SECRET_ACCESS_KEY" AWS_DEFAULT_REGION=auto
export AWS_REQUEST_CHECKSUM_CALCULATION=when_required AWS_RESPONSE_CHECKSUM_VALIDATION=when_required
ENDPOINT="https://$R2_ACCOUNT_ID.r2.cloudflarestorage.com"
BUCKET="${R2_BUCKET:-rds-data}"
DIR="$(cd "$(dirname "$0")" && pwd)"
aws s3 ls "s3://$BUCKET/" --endpoint-url "$ENDPOINT" | awk '$1 == "PRE" { print $2 }' \
  | node "$DIR/prune-r2.mjs" "$SERVED" "$UPLOADED" \
  | while read -r P; do
      aws s3 rm "s3://$BUCKET/$P/" --recursive --only-show-errors --endpoint-url "$ENDPOINT" >&2
      echo "$P"
    done
