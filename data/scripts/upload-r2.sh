#!/usr/bin/env bash
# Uploads one data release folder to the R2 bucket under its own prefix (WEB-023), and prints the prefix.
# Usage: upload-r2.sh <folder> <release tag>
# Needs R2_ACCOUNT_ID, R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY; R2_BUCKET defaults to rds-data.
# Files under an existing prefix are never overwritten: if <tag>/ is taken, the upload goes to <tag>-r<run number>/.
set -euo pipefail
DIR="$1"; TAG="$2"
: "${R2_ACCOUNT_ID:?R2_ACCOUNT_ID is not set}" "${R2_ACCESS_KEY_ID:?}" "${R2_SECRET_ACCESS_KEY:?}"
export AWS_ACCESS_KEY_ID="$R2_ACCESS_KEY_ID" AWS_SECRET_ACCESS_KEY="$R2_SECRET_ACCESS_KEY" AWS_DEFAULT_REGION=auto
# Newer AWS CLI versions add checksums that S3-compatible stores may not accept; send them only when required.
export AWS_REQUEST_CHECKSUM_CALCULATION=when_required AWS_RESPONSE_CHECKSUM_VALIDATION=when_required
ENDPOINT="https://$R2_ACCOUNT_ID.r2.cloudflarestorage.com"
BUCKET="${R2_BUCKET:-rds-data}"
taken() { [ -n "$(aws s3 ls "s3://$BUCKET/$1/" --endpoint-url "$ENDPOINT" 2>/dev/null || true)" ]; }
PREFIX="$TAG"
if taken "$PREFIX"; then PREFIX="$TAG-r${GITHUB_RUN_NUMBER:-$(date -u +%Y%m%d%H%M%S)}"; fi
if taken "$PREFIX"; then echo "s3://$BUCKET/$PREFIX/ already holds files; not overwriting" >&2; exit 1; fi
# R2 sometimes times out on the 1 GB tile files; sync again (it skips what arrived) up to three times.
for TRY in 1 2 3; do
  if aws s3 sync "$DIR" "s3://$BUCKET/$PREFIX/" --only-show-errors --endpoint-url "$ENDPOINT" >&2; then break; fi
  if [ "$TRY" = 3 ]; then echo "upload to s3://$BUCKET/$PREFIX/ failed three times" >&2; exit 1; fi
  echo "upload attempt $TRY failed; retrying in 30 s" >&2; sleep 30
done
echo "$PREFIX"
