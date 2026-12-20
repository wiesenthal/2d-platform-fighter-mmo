#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if [[ -x "$HOME/.nvm/versions/node/v24.18.0/bin/node" ]]; then
  export PATH="$HOME/.nvm/versions/node/v24.18.0/bin:$PATH"
fi
exec node launch.mjs "$@"
