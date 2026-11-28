#!/bin/sh
# Install the Spanlift command line on macOS or Linux:
#
#   curl -fsSL https://raw.githubusercontent.com/Maheswar-Sah00/spanlift/main/install.sh | sh
#
# Needs Node.js 20+, npm and git. Installs with `npm i -g github:Maheswar-Sah00/spanlift`.
# Never runs sudo. If npm's global folder isn't writable, it stops and tells you what to do.
#
#   SPANLIFT_REF=<tag|branch|commit>  install that version instead of main
#   SPANLIFT_PREFIX=<dir>             install into <dir> (the command lands in <dir>/bin)
set -eu

REPO="github:Maheswar-Sah00/spanlift"
SPEC="$REPO"
[ -n "${SPANLIFT_REF:-}" ] && SPEC="$REPO#$SPANLIFT_REF"

say() { printf '%s\n' "$*"; }
fail() { printf '\nspanlift install: %s\n' "$*" >&2; exit 1; }

say "Installing the Spanlift CLI"

command -v node >/dev/null 2>&1 || fail "Node.js 20 or newer is required and wasn't found.
  Install it from https://nodejs.org (or with nvm, fnm or volta), then run this again."
major=$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)
[ "$major" -ge 20 ] 2>/dev/null || fail "Node.js 20 or newer is required; this is $(node -v).
  Upgrade Node.js (for example: nvm install 22), then run this again."
command -v npm >/dev/null 2>&1 || fail "npm wasn't found. It ships with Node.js; reinstall Node.js from https://nodejs.org."
command -v git >/dev/null 2>&1 || fail "git is required (npm fetches Spanlift from GitHub). Install git, then run this again."
say "  node $(node -v), npm $(npm -v)"

if [ -n "${SPANLIFT_PREFIX:-}" ]; then
  prefix="$SPANLIFT_PREFIX"
  mkdir -p "$prefix" || fail "Can't create $prefix."
  set -- --prefix "$prefix"
else
  prefix=$(npm prefix -g)
  set --
fi
bindir="$prefix/bin"
libdir="$prefix/lib"

# npm writes to <prefix>/lib/node_modules and <prefix>/bin. Check before starting, not halfway.
writable() { if [ -e "$1" ]; then [ -w "$1" ]; else writable "$(dirname "$1")"; fi; }
if ! writable "$libdir/node_modules" || ! writable "$bindir"; then
  fail "npm's global folder ($prefix) isn't writable by $(id -un), and this script won't use sudo.
  Pick one:
    1. Install into your home folder:
         curl -fsSL https://raw.githubusercontent.com/Maheswar-Sah00/spanlift/main/install.sh | SPANLIFT_PREFIX=\"\$HOME/.local\" sh
       (then make sure \$HOME/.local/bin is on your PATH)
    2. Run without installing:  npx $REPO status
    3. Use sudo yourself, if that's how you manage global npm packages:
         sudo npm i -g $SPEC"
fi

say "  npm i -g $SPEC${SPANLIFT_PREFIX:+ --prefix $SPANLIFT_PREFIX}"
npm i -g "$@" --no-audit --no-fund --loglevel=error "$SPEC" || fail "npm couldn't install $SPEC (see the messages above)."

if command -v spanlift >/dev/null 2>&1 && [ "$(command -v spanlift)" = "$bindir/spanlift" ]; then
  say ""
  say "Installed spanlift $(spanlift --version) at $bindir/spanlift"
else
  say ""
  say "Installed spanlift $("$bindir/spanlift" --version 2>/dev/null || echo '') at $bindir/spanlift"
  say "That folder isn't first on your PATH. Add it, for example in ~/.profile or ~/.zshrc:"
  say "  export PATH=\"$bindir:\$PATH\""
fi
say ""
say "Try:"
say "  spanlift help"
say "  spanlift status                 # a running bridge at http://127.0.0.1:7077"
say "  spanlift gate --wait            # in CI: exit 0 only when the gate clears the variant"
