#!/bin/zsh
set -eu
cd "${0:A:h}"
exec /usr/local/bin/node Web/serve.mjs --share
