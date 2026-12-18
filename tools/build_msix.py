#!/usr/bin/env python3
"""Builds the MSIX package of Project Viewer & Organizer for the Microsoft Store (2.3.2, 18/12/2026).

The Store re-signs an MSIX with Microsoft's own certificate after certification: the package can be uploaded UNSIGNED,
no code-signing certificate is needed and users get no SmartScreen warning.

Input : the "Project Viewer" folder of the Windows ZIP (tools/build_release.py), already extracted.
Output: dist/ProjectViewer-<ver>-x64.msix (unsigned; sign only for a local test install).

The three identity values come from Partner Center → the app → Product management → Product identity:
  --name       Package/Identity/Name            (e.g. 12345Publisher.ProjectViewerOrganizer)
  --publisher  Package/Identity/Publisher       (e.g. CN=1A2B3C4D-....)
  --publisher-name Package/Properties/PublisherDisplayName
Without them a TEST identity is used (fine for trying the package, refused by the Store).

Needs Windows with the Windows SDK (makeappx.exe) and Pillow (pip install pillow).
Usage: python tools/build_msix.py "<extracted folder>\\Project Viewer" [--name ... --publisher ... --publisher-name ...]"""
import argparse, glob, os, re, shutil, subprocess, sys
from xml.sax.saxutils import escape, quoteattr

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICO = os.path.join(R, "desktop", "launcher", "icona.ico")
VER = re.search(r'VERSIONE = "([^"]+)"', open(os.path.join(R, "desktop", "project_viewer.py"), encoding="utf-8").read()).group(1)
EXE = "ProjectViewer.exe"
DESCR = "Opens every file of a design project folder in one window: PDF, DWG/DXF, IFC, Office, XPWE, archives, images, GIS."

MANIFEST = """<?xml version="1.0" encoding="utf-8"?>
<Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10"
         xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10"
         xmlns:uap3="http://schemas.microsoft.com/appx/manifest/uap/windows10/3"
         xmlns:desktop="http://schemas.microsoft.com/appx/manifest/desktop/windows10"
         xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities"
         IgnorableNamespaces="uap uap3 desktop rescap">
  <Identity Name={name} Publisher={publisher} Version="{ver4}" ProcessorArchitecture="x64"/>
  <Properties>
    <DisplayName>Project Viewer &amp; Organizer</DisplayName>
    <PublisherDisplayName>{pubname}</PublisherDisplayName>
    <Logo>Assets\\StoreLogo.png</Logo>
  </Properties>
  <Dependencies>
    <TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.17763.0" MaxVersionTested="10.0.26100.0"/>
  </Dependencies>
  <Resources>
    <Resource Language="en-US"/>
    <Resource Language="it-IT"/>
  </Resources>
  <Applications>
    <Application Id="ProjectViewer" Executable="{exe}" EntryPoint="Windows.FullTrustApplication">
      <uap:VisualElements DisplayName="Project Viewer &amp; Organizer" Description={descr}
          BackgroundColor="transparent" Square150x150Logo="Assets\\Square150x150Logo.png" Square44x44Logo="Assets\\Square44x44Logo.png">
        <uap:DefaultTile Wide310x150Logo="Assets\\Wide310x150Logo.png" ShortName="PVM"/>
      </uap:VisualElements>
      <Extensions>
        <uap3:Extension Category="windows.appExecutionAlias" Executable="{exe}" EntryPoint="Windows.FullTrustApplication">
          <uap3:AppExecutionAlias>
            <desktop:ExecutionAlias Alias="projectviewer.exe"/>
          </uap3:AppExecutionAlias>
        </uap3:Extension>
      </Extensions>
    </Application>
  </Applications>
  <Capabilities>
    <rescap:Capability Name="runFullTrust"/>
  </Capabilities>
</Package>
"""


def ver4(v):
    """The Store wants Major.Minor.Build.0 (the fourth number is reserved and must be 0)."""
    p = [int(x) for x in re.findall(r"\d+", v)][:3]
    return ".".join(str(x) for x in p + [0] * (3 - len(p))) + ".0"


def loghi(cartella):
    from PIL import Image
    ico = Image.open(ICO)
    ico.size = max(ico.info["sizes"])
    src = ico.convert("RGBA")
    os.makedirs(cartella, exist_ok=True)
    for nome, (w, h), lato in [("StoreLogo", (50, 50), 50), ("Square44x44Logo", (44, 44), 44),
                               ("Square44x44Logo.targetsize-256_altform-unplated", (256, 256), 256),
                               ("Square150x150Logo", (150, 150), 110), ("Wide310x150Logo", (310, 150), 110)]:
        tela = Image.new("RGBA", (w, h), (0, 0, 0, 0))
        im = src.resize((lato, lato), Image.LANCZOS)
        tela.paste(im, ((w - lato) // 2, (h - lato) // 2), im)
        tela.save(os.path.join(cartella, nome + ".png"))


def makeappx():
    trovati = sorted(glob.glob(r"C:\Program Files (x86)\Windows Kits\10\bin\10.*\x64\makeappx.exe"))
    if not trovati:
        sys.exit("makeappx.exe not found: install the Windows SDK")
    return trovati[-1]


def main():
    a = argparse.ArgumentParser()
    a.add_argument("cartella")
    a.add_argument("--name", default="PVM.Test.ProjectViewerOrganizer")
    a.add_argument("--publisher", default="CN=PVM-TEST")
    a.add_argument("--publisher-name", default="Project Viewer & Organizer (test)")
    a.add_argument("--out", default=os.path.join(R, "dist"))
    o = a.parse_args()
    lay = os.path.join(o.out, "msix_layout")
    shutil.rmtree(lay, ignore_errors=True)
    shutil.copytree(o.cartella, lay, ignore=shutil.ignore_patterns("__pycache__"))
    os.replace(os.path.join(lay, "Project Viewer.exe"), os.path.join(lay, EXE))
    loghi(os.path.join(lay, "Assets"))
    with open(os.path.join(lay, "AppxManifest.xml"), "w", encoding="utf-8") as f:
        f.write(MANIFEST.format(name=quoteattr(o.name), publisher=quoteattr(o.publisher), ver4=ver4(VER),
                                pubname=escape(o.publisher_name), exe=EXE, descr=quoteattr(DESCR)))
    msix = os.path.join(o.out, f"ProjectViewer-{VER}-x64.msix")
    subprocess.check_call([makeappx(), "pack", "/o", "/d", lay, "/p", msix])
    print(msix, round(os.path.getsize(msix) / 1e6, 1), "MB", "identity", o.name, o.publisher, "version", ver4(VER))


if __name__ == "__main__":
    main()
