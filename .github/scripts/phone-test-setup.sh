#!/usr/bin/env bash
# Usage: pnpm phone-test:setup
#   Walks the Owner through the one-off Cloudflare setup for `pnpm phone-test <pr>`:
#   a tunnel of its own, a subdomain, and an Access application that lets only the Owner in.
#   It saves three settings to .env (git-ignored). Run it again to change them.
set -euo pipefail

ENV_FILE="${ENV_FILE:-.env}"
TOTAL=4
stage_number=0

stage() {
  stage_number=$((stage_number + 1))
  printf '\nStage %s/%s: %s\n' "$stage_number" "$TOTAL" "$1"
}

pause() {
  printf '%s ' "${1:-Press Enter to continue.}"
  read -r _
}

ask() {
  local reply=""
  printf '%s ' "$2"
  read -r reply
  [[ -n "$reply" ]] || { echo "Nothing entered, so nothing was saved. Run the setup again." >&2; exit 1; }
  printf -v "$1" '%s' "$reply"
}

save_setting() {
  local name="$1" value="$2" kept
  [[ -e "$ENV_FILE" ]] || (umask 077 && : > "$ENV_FILE")
  kept=$(mktemp)
  grep -vE "^${name}=" "$ENV_FILE" > "$kept" || true
  printf "%s='%s'\n" "$name" "$value" >> "$kept"
  cat "$kept" > "$ENV_FILE"
  rm -f "$kept"
  echo "Saved $name to $ENV_FILE."
}

echo "Phone test setup: a link to a PR's dev app that only you can open."
echo "You need a Cloudflare account that has your domain's DNS. Stop with Ctrl-C and run it again later."
pause

stage "Install cloudflared and log in"
echo "Install cloudflared from https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/"
echo "Then run this in another terminal and pick your domain in the browser window it opens:"
echo "  cloudflared tunnel login"
pause "Done? Press Enter."

stage "Create the tunnel and its subdomain"
echo "Use a tunnel of its own. Do not reuse the one you use for anything else."
ask tunnel_name "A name for the new tunnel (for example rota-ready-phone-test):"
ask hostname "The address to use, such as phone.<your domain>:"
echo "Running: cloudflared tunnel create $tunnel_name"
cloudflared tunnel create "$tunnel_name"
echo "Running: cloudflared tunnel route dns $tunnel_name $hostname"
cloudflared tunnel route dns "$tunnel_name" "$hostname"
ask tunnel_id "The tunnel id shown above (a UUID):"
ask credentials_file "The credentials file shown above (ends in $tunnel_id.json):"

stage "Protect the address with Cloudflare Access"
echo "Do this before you use the link. Without Access, the seeded password is the only lock."
echo "1. Open https://one.dash.cloudflare.com and go to Zero Trust, then Access controls, then Applications."
echo "2. Create new application, then Self-hosted and private."
echo "3. Add public hostname: pick your domain and enter the subdomain of $hostname."
echo "4. Under Access policies, create a policy with the action Allow and the rule Emails set to your own email address."
echo "5. Pick the way you want to sign in, then Create."
pause "Done? Press Enter."

stage "Save the settings"
save_setting PHONE_TEST_HOSTNAME "$hostname"
save_setting PHONE_TEST_TUNNEL "$tunnel_id"
save_setting PHONE_TEST_CREDENTIALS_FILE "$credentials_file"
echo
echo "Setup is done. Try it with: pnpm phone-test <pr number>"
echo "It checks that Access protects the address before it shows you a link, and refuses if it does not."
echo "Before you rely on it, open the link on your phone with Wi-Fi off, to see the Access sign-in page."
