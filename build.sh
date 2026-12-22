#!/bin/bash

# Exit on error
set -e

# Build the React app to ui/dist
cd "$(dirname "$0")/ui"
npm ci
npm run build
