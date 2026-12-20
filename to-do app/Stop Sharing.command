#!/bin/zsh
set -eu
cd "${0:A:h}"
mkdir -p .build/preview
touch .build/preview/stop
echo "Stop requested for My Planner sharing."
