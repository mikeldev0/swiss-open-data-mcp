# Git hooks do not inherit nvm's PATH; prefer an nvm Node 24 when the shell's node is older.
if ! node -v 2>/dev/null | grep -q "^v24"; then
  NVM_BIN="$(ls -d "$HOME"/.nvm/versions/node/v24*/bin 2>/dev/null | sort -V | tail -n 1)"
  [ -n "$NVM_BIN" ] && PATH="$NVM_BIN:$PATH"
fi
