#!/usr/bin/env bash
# Gives the server its own read-only key to the code, so the GitHub repository can be made private and deploys keep working.
# Run once as root on the server. Safe to run again: it reuses its key and changes nothing until GitHub accepts it.
#   bash /opt/accdrop/deploy/private-access.sh
set -euo pipefail
APP=${APP:-/opt/accdrop}
STATE=${STATE:-/var/lib/accdrop}
REPO=yaldeveloper/accdrop
DIR=$STATE/github
WAIT=${WAIT:-900}
[ "$(id -u)" = 0 ] || { echo "Run this as root."; exit 1; }
[ -d "$APP/.git" ] || { echo "No git checkout in $APP."; exit 1; }
command -v ssh-keygen >/dev/null || { apt-get update -q && apt-get install -y openssh-client; }
as() { sudo -u accdrop -H "$@"; }

install -d -m 700 -o accdrop -g accdrop "$DIR"
[ -f "$DIR/key" ] || as ssh-keygen -q -t ed25519 -N "" -C "accdrop-server" -f "$DIR/key"

# GitHub's own host keys, read over HTTPS, so the server never trusts an unknown machine.
curl -fsS -m 30 https://api.github.com/meta | node -e '
  let s = ""; process.stdin.on("data", (d) => s += d).on("end", () => {
    for (const k of JSON.parse(s).ssh_keys) console.log("github.com " + k + "\n[ssh.github.com]:443 " + k);
  });' > "$DIR/known_hosts.new"
grep -q ed25519 "$DIR/known_hosts.new" || { echo "Could not read GitHub's host keys. Nothing was changed."; exit 1; }
mv "$DIR/known_hosts.new" "$DIR/known_hosts"; chown accdrop:accdrop "$DIR/known_hosts"

SSH="ssh -i $DIR/key -o IdentitiesOnly=yes -o BatchMode=yes -o ConnectTimeout=10 -o StrictHostKeyChecking=yes -o UserKnownHostsFile=$DIR/known_hosts"
try() { as env GIT_SSH_COMMAND="$SSH" git ls-remote "$1" refs/heads/main 2>/dev/null | grep -q refs/heads/main; }

echo
echo "1) Open:  https://github.com/$REPO/settings/keys/new"
echo "2) Title: accdrop-server"
echo "3) Key:   paste this whole line"
echo
cat "$DIR/key.pub"
echo
echo "4) Leave \"Allow write access\" off and press \"Add key\"."
echo
echo "Waiting for GitHub to accept the key (up to $((WAIT / 60)) minutes)..."
url=""; end=$((SECONDS + WAIT))
while [ $SECONDS -lt $end ]; do
  # Port 443 is for networks that block port 22.
  for u in "ssh://git@github.com/$REPO.git" "ssh://git@ssh.github.com:443/$REPO.git"; do
    if try "$u"; then url=$u; break 2; fi
  done
  sleep 5
done
[ -n "$url" ] || { echo "GitHub did not accept the key in time. Nothing was changed; run this again."; exit 1; }

old=$(as git -C "$APP" remote get-url origin)
as git -C "$APP" config core.sshCommand "$SSH"
as git -C "$APP" remote set-url origin "$url"
if ! as git -C "$APP" fetch -q origin main; then
  as git -C "$APP" remote set-url origin "$old"; as git -C "$APP" config --unset core.sshCommand
  echo "The test fetch failed, so the old setting was put back."; exit 1
fi
echo
echo "READY: the server now reads the code with its own key. The repository can be made private."
