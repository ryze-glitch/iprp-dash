#!/usr/bin/env bash
# Chrome per extract-taste, refine-taste e find-references nel contenitore cloud (utente root): CHROME_PATH=.claude/scripts/chrome.sh
exec /opt/pw-browsers/chromium --no-sandbox "$@"
