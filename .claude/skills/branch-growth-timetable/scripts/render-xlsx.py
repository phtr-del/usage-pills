import json
import sys
from copy import copy

try:
    from openpyxl import Workbook
    from openpyxl.utils.cell import range_boundaries, get_column_letter, column_index_from_string
    from openpyxl.worksheet.datavalidation import DataValidation
    from openpyxl.styles import PatternFill, Side
except ImportError:
    sys.exit("需要 openpyxl。請在目前 Python 環境執行 python -m pip install openpyxl Pillow。")


def area(sheet, address):
    left, top, right, bottom = range_boundaries(address)
    return sheet.iter_rows(min_row=top, max_row=bottom, min_col=left, max_col=right)


def color(hex_value):
    return "FF" + hex_value.lstrip("#")


def set_prop(cell, group, key, value):
    obj = copy(getattr(cell, group))
    setattr(obj, key, value)
    setattr(cell, group, obj)


def style(sheet, address, spec):
    key, value = spec["key"], spec["value"]
    if key == "columnWidthPx":
        start, end = map(column_index_from_string, address.split(":"))
        for i in range(start,end+1):
            sheet.column_dimensions[get_column_letter(i)].width = max(1,(value-5)/7)
        return
    if key == "rowHeight":
        _, top, _, bottom = range_boundaries(address)
        for row in range(top,bottom+1):
            sheet.row_dimensions[row].height=value
        return
    for line in area(sheet,address):
        for i,c in enumerate(line):
            if key == "fill":
                c.fill=PatternFill("solid",fgColor=color(value))
            elif key.startswith("font."):
                field=key.split(".")[1]
                set_prop(c,"font",{"size":"sz"}.get(field,field),color(value) if field=="color" else value)
            elif key in ("horizontalAlignment","verticalAlignment","wrapText"):
                set_prop(c,"alignment",{"horizontalAlignment":"horizontal","verticalAlignment":"vertical","wrapText":"wrap_text"}[key],value)
            elif key == "borders":
                for edge, details in value.items():
                    if edge=="insideVertical" and i==len(line)-1:
                        continue
                    set_prop(c,"border","right" if edge=="insideVertical" else edge,
                             Side(style=details["style"],color=color(details["color"])))


def write_cells(sheet,address,values,formulas=False):
    left,top,_,_=range_boundaries(address)
    for i,row in enumerate(values):
        for j,value in enumerate(row):
            if value is None:
                continue
            c=sheet.cell(top+i,left+j)
            c.value=value
            if isinstance(value,str) and not formulas:
                c.data_type="s"


workbook=Workbook()
workbook.remove(workbook.active)
for page in json.load(sys.stdin):
    page_sheet=workbook.create_sheet(page["name"])
    page_sheet.sheet_view.showGridLines=page.get("showGridLines",False)
    if page.get("tabColor"):
        page_sheet.sheet_properties.tabColor=color(page["tabColor"])
    if page.get("freezeRows"):
        page_sheet.freeze_panes=f"A{page['freezeRows']+1}"
    for op in page["ops"]:
        kind,address, val=op["type"],op["address"],op["value"]
        if kind=="style":
            style(page_sheet,address,val)
        elif kind in ("values","formulas"):
            write_cells(page_sheet,address,val,formulas=kind=="formulas")
        elif kind=="merge":
            page_sheet.merge_cells(address)
        elif kind=="numberFormat":
            for row in area(page_sheet,address):
                for c in row:
                    c.number_format=val
        elif kind=="validation":
            items=val["rule"]["values"]
            rule=DataValidation(type="list",formula1='"'+",".join(items)+'"',allow_blank=True)
            page_sheet.add_data_validation(rule)
            rule.add(address)
workbook.calculation.fullCalcOnLoad=True
workbook.save(sys.argv[1])

