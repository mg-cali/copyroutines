#!/bin/sh
set -e
# Builds generate the client only. Schema changes require a separate, reviewed operation.
npx prisma generate
npx next build
