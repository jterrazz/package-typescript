#!/bin/sh
# shellcheck enable=check-unassigned-uppercase
# hazard: the tag is pushed before the package, so a failed publish leaves a tag to delete
# by hand before the next run
set -eu
# Bump the version
npm version patch
cat <<NOTES
# not a comment: the heading of the notes
NOTES
NOTES="first line
# Heading of the release notes
"
: "${NOTES:?missing release notes}"
