#!/bin/bash
set -euo pipefail
[[ $GITHUB_REPOSITORY == rvngzd00/GlobalReklam && $GITHUB_REF == refs/heads/main ]]
[[ $GITHUB_WORKFLOW_REF == rvngzd00/GlobalReklam/.github/workflows/production.yml@refs/heads/main ]]
case "$GITHUB_EVENT_NAME:$GITHUB_JOB" in
  push:deploy|workflow_dispatch:rollback) ;;
  *) echo "Refusing an untrusted production job" >&2; exit 1 ;;
esac
