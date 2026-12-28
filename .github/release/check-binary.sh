#!/bin/bash
# check-binary.sh <binary> <version>: draws and saves a dialog with the designer, in a real terminal. The one script
# here that is not shared with the other repositories
set -euo pipefail

binary=$1
version=$2

"$binary" --version | tee version-output.txt
[ "$(tr -d '\r\n' <version-output.txt)" = "$version" ] || {
    echo "::error::--version does not say $version"
    exit 1
}
python=$(command -v python3 || command -v python)
[ "${OS:-}" != Windows_NT ] || "$python" -m pip install --quiet --disable-pip-version-check pywinpty==3.0.2
"$python" .github/release/check-designer.py "$binary"
