#!/usr/bin/env python3
"""Creates the fictitious "Sample Project" folder used for tests and README screenshots (Project Viewer 2.0.0, 14/12/2026).
Needs: ezdxf, python-docx, openpyxl, reportlab, Pillow, ifcopenshell.   Usage: python make_sample_project.py <output folder>"""
import os, sys, csv
import numpy as np
out = os.path.join(sys.argv[1] if len(sys.argv) > 1 else ".", "Sample Project")
D = lambda *p: (os.makedirs(os.path.join(out, *p[:-1]), exist_ok=True), os.path.join(out, *p))[1]

# --- PDF report
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
for rev in ("rev00", "rev01"):
    c = canvas.Canvas(D("01_General", f"R-GEN-01_General_report_{rev}.pdf"), pagesize=A4)
    for pg in range(1, 4):
        c.setFont("Helvetica-Bold", 20); c.drawString(60, 770, "Sample Project - General report")
        c.setFont("Helvetica", 11); c.drawString(60, 745, f"Revision {rev[-2:]}  -  page {pg} of 3")
        y = 700
        for i in range(30):
            c.drawString(60, y, f"{pg}.{i+1}  Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor."); y -= 20
        c.showPage()
    c.save()
# --- DOCX
import docx
d = docx.Document(); d.add_heading("Technical specification", 0)
d.add_paragraph("This document is part of a fictitious sample project used to demonstrate Project Viewer.")
d.add_heading("1. Scope", 1); d.add_paragraph("Lorem ipsum dolor sit amet. " * 20)
t = d.add_table(rows=4, cols=3); t.style = "Light Grid Accent 1"
for r, row in enumerate([("Item", "Quantity", "Unit"), ("Concrete C30/37", "120", "m³"), ("Steel B450C", "9600", "kg"), ("Formwork", "640", "m²")]):
    for k, v in enumerate(row): t.cell(r, k).text = v
d.save(D("01_General", "R-GEN-02_Technical_specification_rev00.docx"))
# --- XLSX with formulas
import openpyxl
wb = openpyxl.Workbook(); ws = wb.active; ws.title = "Bill of quantities"
ws.append(["Code", "Description", "Unit", "Quantity", "Unit price €", "Amount €"])
rows = [("A.01", "Excavation", "m³", 850, 12.5), ("A.02", "Concrete C30/37", "m³", 120, 145), ("A.03", "Reinforcing steel", "kg", 9600, 1.35),
        ("A.04", "Masonry walls", "m²", 410, 58), ("A.05", "Windows", "pcs", 24, 620)]
for i, r in enumerate(rows, start=2): ws.append([*r, f"=D{i}*E{i}"])
ws.append(["", "TOTAL", "", "", "", f"=SUM(F2:F{len(rows)+1})"])
wb.save(D("02_Cost", "BOQ_Bill_of_quantities_rev00.xlsx"))
with open(D("02_Cost", "Schedule.csv"), "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f); w.writerow(["Task", "Start", "End"]); [w.writerow([f"Phase {i}", f"2027-0{i}-01", f"2027-0{i+1}-15"]) for i in range(1, 6)]
# --- DXF plan with dimensions
import ezdxf
doc = ezdxf.new("R2018", setup=True); msp = doc.modelspace()
for name, col in (("WALLS", 7), ("DOORS", 3), ("DIMENSIONS", 1), ("TEXT", 5), ("HATCH", 8)): doc.layers.add(name, color=col)
def rect(x0, y0, x1, y1, layer): msp.add_lwpolyline([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], close=True, dxfattribs={"layer": layer})
rect(0, 0, 20, 12, "WALLS"); rect(0.3, 0.3, 19.7, 11.7, "WALLS")
for x in (8, 14): msp.add_line((x, 0.3), (x, 11.7), dxfattribs={"layer": "WALLS"})
h = msp.add_hatch(color=8, dxfattribs={"layer": "HATCH"}); h.paths.add_polyline_path([(0, 0), (20, 0), (20, 0.3), (0, 0.3)], is_closed=True)
for x, txt in ((4, "OFFICE 1"), (11, "MEETING"), (17, "LAB")):
    msp.add_text(txt, height=0.5, dxfattribs={"layer": "TEXT"}).set_placement((x, 6), align=ezdxf.enums.TextEntityAlignment.MIDDLE_CENTER)
msp.add_arc((10, 0.3), 1.0, 0, 90, dxfattribs={"layer": "DOORS"})
for p1, p2, base in (((0, 0), (20, 0), (0, -1.5)), ((0, 0), (0, 12), (-1.5, 0)), ((0, 0), (8, 0), (0, -0.8))):
    dim = msp.add_linear_dim(base=base, p1=p1, p2=p2, angle=0 if p1[1] == p2[1] else 90, override={"dimlfac": 1, "dimdec": 2, "dimtxt": 0.35, "dimasz": 0.2}, dxfattribs={"layer": "DIMENSIONS"}); dim.render()
doc.saveas(D("03_Drawings", "TAV-ARC-01_Ground_floor_plan_rev01.dxf"))
# --- PNG render and TXT
from PIL import Image, ImageDraw
im = Image.new("RGB", (900, 560), "#eaf2f7"); g = ImageDraw.Draw(im)
g.polygon([(150, 380), (450, 470), (760, 360), (460, 290)], fill="#b9c6ce"); g.polygon([(150, 380), (150, 200), (460, 110), (460, 290)], fill="#e8ecef")
g.polygon([(460, 290), (460, 110), (760, 180), (760, 360)], fill="#cfd8dd")
for i in range(4): g.rectangle([190 + i * 65, 250 - i * 18, 225 + i * 65, 300 - i * 18], fill="#7fa7c2")
im.save(D("03_Drawings", "Render_view_01.png"))
with open(D("README_project.txt"), "w", encoding="utf-8") as f:
    f.write("Sample Project\n==============\nFictitious project used to demonstrate Project Viewer.\nAll names and data are invented.\n")
# --- IFC model (2 storeys)
import ifcopenshell, ifcopenshell.api as api
m = ifcopenshell.file(schema="IFC4")
proj = api.run("root.create_entity", m, ifc_class="IfcProject", name="Sample Project")
api.run("unit.assign_unit", m, length={"is_metric": True, "raw": "METERS"})
ctx = api.run("context.add_context", m, context_type="Model")
body = api.run("context.add_context", m, context_type="Model", context_identifier="Body", target_view="MODEL_VIEW", parent=ctx)
site = api.run("root.create_entity", m, ifc_class="IfcSite", name="Site"); bld = api.run("root.create_entity", m, ifc_class="IfcBuilding", name="Building A")
api.run("aggregate.assign_object", m, products=[site], relating_object=proj); api.run("aggregate.assign_object", m, products=[bld], relating_object=site)
def place(el, x, y, z, rot=0):
    mat = np.eye(4); c, s = np.cos(rot), np.sin(rot); mat[:3, :3] = [[c, -s, 0], [s, c, 0], [0, 0, 1]]; mat[:3, 3] = (x, y, z)
    api.run("geometry.edit_object_placement", m, product=el, matrix=mat)
for n, z in enumerate((0.0, 3.5)):
    st = api.run("root.create_entity", m, ifc_class="IfcBuildingStorey", name=f"Level {n}"); st.Elevation = z
    api.run("aggregate.assign_object", m, products=[st], relating_object=bld)
    slab = api.run("root.create_entity", m, ifc_class="IfcSlab", name=f"Slab L{n}")
    rep = api.run("geometry.add_slab_representation", m, context=body, depth=0.3,
                  polyline=[(0, 0), (20, 0), (20, 12), (0, 12)])
    api.run("geometry.assign_representation", m, product=slab, representation=rep); place(slab, 0, 0, z - 0.3)
    api.run("spatial.assign_container", m, products=[slab], relating_structure=st)
    for (x, y, L, rot) in ((0, 0, 20, 0), (20, 0, 12, np.pi / 2), (20, 12, 20, np.pi), (0, 12, 12, -np.pi / 2), (8, 0, 12, np.pi / 2), (14, 0, 12, np.pi / 2)):
        w = api.run("root.create_entity", m, ifc_class="IfcWall", name="Wall")
        rep = api.run("geometry.add_wall_representation", m, context=body, length=L, height=3.2, thickness=0.3 if x in (0, 20) or y in (0, 12) and rot in (0, np.pi) else 0.15)
        api.run("geometry.assign_representation", m, product=w, representation=rep); place(w, x, y, z, rot)
        api.run("spatial.assign_container", m, products=[w], relating_structure=st)
    for x in (4, 11, 17):
        col = api.run("root.create_entity", m, ifc_class="IfcColumn", name="Column 30x30")
        rep = api.run("geometry.add_profile_representation", m, context=body,
                      profile=m.create_entity("IfcRectangleProfileDef", ProfileType="AREA", XDim=0.3, YDim=0.3), depth=3.2)
        api.run("geometry.assign_representation", m, product=col, representation=rep); place(col, x, 6, z)
        api.run("spatial.assign_container", m, products=[col], relating_structure=st)
roof = api.run("root.create_entity", m, ifc_class="IfcRoof", name="Roof")
rep = api.run("geometry.add_slab_representation", m, context=body, depth=0.25, polyline=[(0, 0), (20, 0), (20, 12), (0, 12)])
api.run("geometry.assign_representation", m, product=roof, representation=rep); place(roof, 0, 0, 7.0)
api.run("spatial.assign_container", m, products=[roof], relating_structure=st)
m.write(D("04_BIM", "ARC_Architectural_model_rev01.ifc"))
# --- second model: HVAC ducts (shows several disciplines together)
h = ifcopenshell.file(schema="IFC4")
hp = api.run("root.create_entity", h, ifc_class="IfcProject", name="Sample Project HVAC")
api.run("unit.assign_unit", h, length={"is_metric": True, "raw": "METERS"})
hc = api.run("context.add_context", h, context_type="Model")
hb = api.run("context.add_context", h, context_type="Model", context_identifier="Body", target_view="MODEL_VIEW", parent=hc)
hs = api.run("root.create_entity", h, ifc_class="IfcSite", name="Site"); hbl = api.run("root.create_entity", h, ifc_class="IfcBuilding", name="Building A")
api.run("aggregate.assign_object", h, products=[hs], relating_object=hp); api.run("aggregate.assign_object", h, products=[hbl], relating_object=hs)
for n, z in enumerate((0.0, 3.5)):
    st = api.run("root.create_entity", h, ifc_class="IfcBuildingStorey", name=f"Level {n}"); st.Elevation = z
    api.run("aggregate.assign_object", h, products=[st], relating_object=hbl)
    for (x0, y0, L, dirx, w, hh) in ((1.0, 9.5, 18.0, True, 0.8, 0.4), (4.0, 1.0, 8.0, False, 0.5, 0.3), (11.0, 1.0, 8.0, False, 0.5, 0.3), (17.0, 1.0, 8.0, False, 0.5, 0.3)):
        d = api.run("root.create_entity", h, ifc_class="IfcDuctSegment", name=f"Duct {int(w*1000)}x{int(hh*1000)}")
        rep = api.run("geometry.add_profile_representation", h, context=hb,
                      profile=h.create_entity("IfcRectangleProfileDef", ProfileType="AREA", XDim=w, YDim=hh), depth=L)
        api.run("geometry.assign_representation", h, product=d, representation=rep)
        mat = np.eye(4)
        if dirx: mat[:3, :3] = [[0, 0, 1], [1, 0, 0], [0, 1, 0]]     # extrusion along x
        else:    mat[:3, :3] = [[1, 0, 0], [0, 0, 1], [0, -1, 0]]    # extrusion along y
        mat[:3, 3] = (x0, y0, z + 2.75)
        api.run("geometry.edit_object_placement", h, product=d, matrix=mat)
        api.run("spatial.assign_container", h, products=[d], relating_structure=st)
h.write(D("04_BIM", "HVAC_Ducts_model_rev00.ifc"))
print("Sample project written to", out)
