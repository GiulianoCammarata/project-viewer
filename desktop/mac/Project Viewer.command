#!/bin/bash
# PROJECT VIEWER 2.0.0 (14/12/2026) - double-click to start on a Mac / doppio clic per avviare su Mac.
# First time: right-click (or Ctrl-click) > Open.  /  La prima volta: tasto destro (o Ctrl+clic) > Apri.
# "Not executable": in Terminal type  chmod +x  then a space, drag this file in and press Return.
cd "$(dirname "$0")" || exit 1
if ! command -v python3 >/dev/null 2>&1 || ! python3 -c 'import sys' >/dev/null 2>&1; then
  echo "Python 3 is needed: macOS offers to install the Command Line Tools; accept, then open this file again."
  echo "Serve Python 3: il Mac propone di installare gli Strumenti da riga di comando; accettare e riaprire questo file."
  read -r -p "Press Return to close / Invio per chiudere…" _; exit 1
fi
python3 project_viewer.py "$@"
