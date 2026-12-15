#!/usr/bin/env python3
"""Writes the winget manifests for a published Windows release (Project Viewer & Organizer 2.2.0, 15/12/2026).
Usage:  python tools/make_winget.py <github-owner> [version]
It downloads ProjectViewer-<version>-windows-x64.zip from the GitHub Release, computes its SHA256 and writes
winget/manifests/p/ProjectViewerOrganizer/ProjectViewer/<version>/ (3 files, schema 1.6.0) ready to be proposed to
https://github.com/microsoft/winget-pkgs (same folder path). After approval:  winget install ProjectViewerOrganizer.ProjectViewer
The package is "portable in a ZIP": no installer, no administrator rights; the command  projectviewer  starts it."""
import hashlib, os, re, sys, urllib.request
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
owner = sys.argv[1]
ver = sys.argv[2] if len(sys.argv) > 2 else re.search(r'VERSIONE = "([^"]+)"', open(os.path.join(R, "desktop", "project_viewer.py"), encoding="utf-8").read()).group(1)
repo = f"https://github.com/{owner}/project-viewer"
url = f"{repo}/releases/download/v{ver}/ProjectViewer-{ver}-windows-x64.zip"
h = hashlib.sha256()
with urllib.request.urlopen(url) as r:
    for b in iter(lambda: r.read(1 << 20), b""): h.update(b)
sha = h.hexdigest().upper()
ID = "ProjectViewerOrganizer.ProjectViewer"
out = os.path.join(R, "winget", "manifests", "p", "ProjectViewerOrganizer", "ProjectViewer", ver); os.makedirs(out, exist_ok=True)
testa = "# Created with tools/make_winget.py\n# yaml-language-server: $schema=https://aka.ms/winget-manifest.{t}.1.6.0.schema.json\n\n"
file = {
f"{ID}.yaml": testa.format(t="version") + f"""PackageIdentifier: {ID}
PackageVersion: {ver}
DefaultLocale: en-US
ManifestType: version
ManifestVersion: 1.6.0
""",
f"{ID}.installer.yaml": testa.format(t="installer") + f"""PackageIdentifier: {ID}
PackageVersion: {ver}
InstallerType: zip
NestedInstallerType: portable
NestedInstallerFiles:
- RelativeFilePath: Project Viewer\\Project Viewer.exe
  PortableCommandAlias: projectviewer
InstallModes:
- silent
UpgradeBehavior: uninstallPrevious
ReleaseDate: {__import__('datetime').date.today().isoformat()}
Installers:
- Architecture: x64
  InstallerUrl: {url}
  InstallerSha256: {sha}
ManifestType: installer
ManifestVersion: 1.6.0
""",
f"{ID}.locale.en-US.yaml": testa.format(t="defaultLocale") + f"""PackageIdentifier: {ID}
PackageVersion: {ver}
PackageLocale: en-US
Publisher: Project Viewer & Organizer
PublisherUrl: {repo}
PublisherSupportUrl: {repo}/issues
PackageName: Project Viewer & Organizer
PackageUrl: {repo}
License: GPL-3.0-or-later
LicenseUrl: {repo}/blob/main/LICENSE
ShortDescription: Free, offline viewer and organizer for project folders (PDF, IFC, DWG/DXF, Office, XPWE, 3D, GIS).
Description: |-
  Opens any project folder and shows its whole tree. Views PDF, IFC (BIM 3D), DWG/DXF, Word, Excel, PowerPoint,
  PriMus XPWE bills of quantities, archives, images (TIFF, HEIC), 3D models, point clouds and GIS maps without changing
  any file. Includes comparison of files and folders, PDF merge with cover pages, print and plot automation,
  DXF/DWG conversion and optional AI analysis. Interface in English and Italian.
Moniker: projectviewer
Tags:
- bim
- ifc
- dwg
- dxf
- cad
- pdf
- viewer
- construction
- engineering
- xpwe
ReleaseNotesUrl: {repo}/releases/tag/v{ver}
ManifestType: defaultLocale
ManifestVersion: 1.6.0
""",
f"{ID}.locale.it-IT.yaml": testa.format(t="locale") + f"""PackageIdentifier: {ID}
PackageVersion: {ver}
PackageLocale: it-IT
Publisher: Project Viewer & Organizer
PackageName: Project Viewer & Organizer
License: GPL-3.0-or-later
ShortDescription: Visualizzatore e organizzatore gratuito di cartelle di progetto, senza internet (PDF, IFC, DWG/DXF, Office, XPWE, 3D, GIS).
ManifestType: locale
ManifestVersion: 1.6.0
""",
}
for n, t in file.items():
    open(os.path.join(out, n), "w", encoding="utf-8", newline="\n").write(t)
print(out, sha)
