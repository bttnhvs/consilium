#!/bin/sh
# Start of the release image: migrations first, then the API.
set -e
# Render tells its own address; an explicit WEB_ORIGIN wins.
export WEB_ORIGIN="${WEB_ORIGIN:-$RENDER_EXTERNAL_URL}"
node migrate.js
exec node main.js
