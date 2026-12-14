#!/usr/bin/env python3
"""Claude 版產生器：用 openpyxl 輸出與原 build.mjs 相同的四張工作表（含公式）。
用法：python3 build.py <分校.json> <結果.xlsx>
計算模型沿用 model.mjs（透過 export_plan.mjs 以 node 執行）。"""
import json, subprocess, sys, os
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.utils import get_column_letter as L

here = os.path.dirname(os.path.abspath(__file__))
inp, out = sys.argv[1], sys.argv[2]
res = json.loads(subprocess.run(["node", os.path.join(here, "export_plan.mjs"), inp], check=True, capture_output=True, text=True).stdout)
plan, coverage, T = res["plan"], res["coverage"], res["tables"]
extra = json.load(open(inp, encoding="utf8"))  # 選填：scenarios、scenarioNotes、remarks、selectedTarget
rows = plan["rows"]

NAVY, TEAL, INK, NOTES, LIGHT, GRAY, YEL, BLUE, WHITE = "173747", "006861", "183545", "496273", "E8F0F4", "F3F7F8", "FFF3CF", "1A4897", "FFFFFF"
fill = lambda c: PatternFill("solid", fgColor=c)
wb = Workbook()
summary = wb.active; summary.title = "總監討論"
roster = wb.create_sheet("逐班課表"); intake = wb.create_sheet("詢問配對"); placement = wb.create_sheet("統甄查班")

def fmt(s, last_col, last_row, widths):
    s.sheet_view.showGridLines = False; s.sheet_properties.tabColor = TEAL
    for i, w in enumerate(widths): s.column_dimensions[L(i + 1)].width = w / 7.2
    for r in s.iter_rows(min_row=1, max_row=last_row, max_col=last_col):
        for c in r: c.font = Font(name="Arial", size=11, color=INK); c.alignment = Alignment(vertical="center")
def put(s, a, v): s[a] = v
def band(s, row, end, text):
    for c in s[f"A{row}:{end}{row}"][0]: c.fill = fill(NAVY); c.font = Font(name="Arial", bold=True, color=WHITE, size=17 if row == 1 else 11)
    s.row_dimensions[row].height = 30 if row == 1 else 22; s[f"A{row}"] = text
def header(s, row, vals):
    for i, v in enumerate(vals):
        c = s.cell(row=row, column=i + 1, value=v); c.fill = fill(LIGHT); c.font = Font(name="Arial", bold=True, color=INK)
        c.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
    s.row_dimensions[row].height = 30
def note(s, row, text): s[f"A{row}"] = text; s[f"A{row}"].font = Font(name="Arial", size=11, color=NOTES)
def editable(s, rng):
    for r in s[rng]:
        for c in (r if isinstance(r, tuple) else (r,)): c.fill = fill(YEL); c.font = Font(name="Arial", size=11, color=BLUE)
def total(s, rng):
    for r in s[rng]:
        for c in r: c.fill = fill(LIGHT); c.font = Font(name="Arial", size=11, bold=True, color=INK); c.border = Border(top=Side(style="thin", color="A1B8C3"))
def merge(s, rng, text):
    s.merge_cells(rng); c = s[rng.split(":")[0]]; c.value = text; c.alignment = Alignment(wrap_text=True, vertical="center")
def numfmt(s, rng, f):
    for r in s[rng]:
        for c in r: c.number_format = f
safe = lambda expr, check: f'IF({check},{expr},"")'

first = 6; last = first + len(rows) - 1; tot = last + 1
ref = "'逐班課表'!"; rr = lambda col: f"{ref}${col}${first}:${col}${last}"

# ---------- 逐班課表 ----------
fmt(roster, 19, tot + 3, [82,174,118,245,145,98,150,76,76,76,80,130,74,74,74,102,100,310,150])
band(roster, 1, "S", f"{plan['branch']} {plan['year']} 逐班課表")
note(roster, 2, f"資料日 {plan['asOf']}。同班多日為一筆，名額以報讀人次計。黃色為各情境淨增人次，可依談定的補位分配修改。")
note(roster, 3, "待核的建議人次只供討論。未確認續任、分級或教室時先確認，再對外排課。")
note(roster, 4, "可試算上限扣除暫停補位的班，填有明確需求上限者再依該上限。")
header(roster, 5, ["班級代碼","現班名稱","課程類型","現有時段（全部）","級別／科目","擬規劃期師資","級別依據","現有人次","滿班上限","帳面空位","可試算上限","補位狀態","情境一","情境二","情境三","每人年費","配置檢查","待核與排課備註","已核對級別"])
for i, r in enumerate(rows):
    n = first + i
    vals = [r["code"], r["name"], r["course"], r["timeText"], r["placement"], r["staffing"], r["placementSource"], r["enrolled"], r["capacity"]]
    for j, v in enumerate(vals): roster.cell(row=n, column=j + 1, value=v)
    for j, v in enumerate([r["limit"], r["status"], *r["planned"], r["annualFee"]]): roster.cell(row=n, column=11 + j, value=v)
    roster[f"J{n}"] = f'={safe(f"MAX(0,I{n}-H{n})", f"COUNT(H{n}:I{n})=2")}'
    roster[f"Q{n}"] = f'=IF(COUNT(M{n}:O{n})<>3,"檢查輸入",IF(OR(MIN(M{n}:O{n})<0,MAX(M{n}:O{n})>K{n},M{n}>N{n},N{n}>O{n},MOD(M{n},1)>0,MOD(N{n},1)>0,MOD(O{n},1)>0),"檢查配置","符合"))'
    roster[f"R{n}"] = "。".join(x for x in [r["followUp"], r["notes"]] if x)
    roster[f"S{n}"] = r["placement"] if r["placementVerified"] else ""
    roster.row_dimensions[n].height = 44 if len(r["timeText"]) > 33 or len(r["followUp"]) > 36 else 34
    for c in roster[f"A{n}:S{n}"][0]: c.alignment = Alignment(wrap_text=True, vertical="center")
numfmt(roster, f"H{first}:K{tot}", "#,##0"); numfmt(roster, f"M{first}:P{tot}", "#,##0")
editable(roster, f"M{first}:O{last}"); total(roster, f"A{tot}:S{tot}"); roster[f"A{tot}"] = "合計"
n_ = len(rows)
for c in "HIJ": roster[f"{c}{tot}"] = f'={safe(f"SUM({c}{first}:{c}{last})", f"COUNT({c}{first}:{c}{last})={n_}")}'
for c in "KMNO": roster[f"{c}{tot}"] = f"=SUM({c}{first}:{c}{last})"
roster[f"Q{tot}"] = f'=COUNTIF(Q{first}:Q{last},"<>符合")'
roster.freeze_panes = "A6"

# ---------- 總監討論 ----------
gradeRows = coverage or [
 {"grade":"小四｜Level 2／3／4","route":"依專業英語補習年資選卷，再按卷別與分數配班。","issue":"先核對統甄結果與本校課程的對照。"},
 {"grade":"小五～小六｜Level 3／4","route":"依年資選卷。Level 4 得 80 分以上編 P5，60–79 分編 P4。","issue":"先確認程度，再看全週時段與即時席次。"},
 {"grade":"小五～小六｜Level 6","route":"符合資格且聽讀 99 以下複試 Level 4 或優階上，100–149 優階下，150 以上複試 Level 7。","issue":"逐一核對優階上、優階下與現校英檢課程。"},
 {"grade":"國一～高三","route":"先按年級、英檢通過紀錄與聽讀成績查適用卷。","issue":"學年班、特班與菁班先核課綱，班名相似時仍需確認。"}]
fmt(summary, 7, 80 + len(gradeRows), [244,154,154,154,154,160,309])
band(summary, 1, "G", f"{plan['branch']} {plan['year']} 成長課表")
note(summary, 2, f"資料日 {plan['asOf']}。目標以現有班級全數續開計算。停班、合班或新開班後重算容量與目標。")
header(summary, 4, ["現況與情境","現況","情境一","情境二","情境三", None, None])
for i, t in enumerate(["座位稼動率","報讀人次（情境為至少）","目標淨增人次","已配置淨增人次","其中仍待條件核對","距目標尚缺人次","配置狀態","達標後年化營收（元）","預估達標月份","年度爬坡估算（元）","滿班名額／帳面空位"]): summary[f"A{5+i}"] = t
note(summary, 16, "年化以達標人次維持 12 個月計算。年度爬坡從年初現況線性補位至設定月份月底，再維持該人次。")
note(summary, 17, "營收以標準年費估算，需另核對折扣、退費及成本。待確認配置完成前，估算供討論使用。")
note(summary, 18, "本年度淨增目標以不流失現有人次為起點。七月升級、畢業、轉班及師資續開改變後，重算可補名額。")
summary["F5"] = "  現況開班數"; summary["G5"] = len(rows)
summary["F6"] = "  目前可試算上限"; summary["G6"] = f"={ref}K{tot}"
summary["F7"] = "  師資不續任班數"; summary["G7"] = f'=COUNTIF({rr("F")},"不續任")'
summary["F8"] = "  以上班級現有人次"; summary["G8"] = f'=IF(COUNTIFS({rr("F")},"不續任",{rr("H")},">=0",{rr("H")},"<>")=G7,SUMIF({rr("F")},"不續任",{rr("H")}),"")'
summary["F9"] = "  以上班級帳面空位"; summary["G9"] = f'=IF(COUNTIFS({rr("F")},"不續任",{rr("J")},">=0",{rr("J")},"<>")=G7,SUMIF({rr("F")},"不續任",{rr("J")}),"")'
summary["F10"] = "  超上限班數"; summary["G10"] = sum(1 for r in rows if r["enrolled"] is not None and r["capacity"] is not None and r["enrolled"] > r["capacity"])
summary["F11"] = "  全校滿班名額"; summary["G11"] = f'=IF(COUNT({ref}I{tot})=1,{ref}I{tot},"")'
summary["F12"] = "  帳面空位合計"; summary["G12"] = f'=IF(COUNT({ref}J{tot})=1,{ref}J{tot},"")'
summary["B5"] = f'={safe("B6/G11", "AND(COUNT(B6,G11)=2,G11>0)")}'
summary["B6"] = f'={safe(f"{ref}H{tot}", f"COUNT({ref}H{tot})=1")}'
summary["B12"] = f'={safe(f"SUMPRODUCT({rr("H")},{rr("P")})", f"AND(COUNT(B6,G11)=2,COUNTIF({rr("H")},\">0\")=COUNTIFS({rr("H")},\">0\",{rr("P")},\">0\"))")}'
summary["B15"] = f'={safe("G11&\"／\"&G12", "COUNT(G11:G12)=2")}'
for c, v in zip("CDE", plan["targets"]): summary[f"{c}5"] = v
for c, v in zip("CDE", plan["months"]): summary[f"{c}13"] = v
numfmt(summary, "B5:E5", "0.0%"); numfmt(summary, "B6:E14", "#,##0"); editable(summary, "C13:E13"); total(summary, "A12:E12"); total(summary, "A14:E14")
for a, col in [("C","M"),("D","N"),("E","O")]:
    summary[f"{a}6"] = f'={safe(f"MAX($B$6,ROUNDUP(ROUND({a}5*$G$11,9),0))", "COUNT($B$6,$G$11)=2")}'
    summary[f"{a}7"] = f'={safe(f"{a}6-$B$6", f"COUNT({a}6)=1")}'
    summary[f"{a}8"] = f"={ref}{col}{tot}"
    summary[f"{a}9"] = f'=SUMIF({rr("L")},"待核後可討論",{rr(col)})'
    summary[f"{a}10"] = f'={safe(f"MAX(0,{a}7-{a}8)", f"COUNT({a}7)=1")}'
    summary[f"{a}11"] = f'=IF(COUNT({a}7)=0,"現況資料不足",IF(OR($G$10>0,{ref}$Q${tot}>0,{a}8>{a}7),"請修正逐班配置",IF({a}8<{a}7,"尚需補位方案",IF({a}9>0,"配足，部分條件待核","配足，待會議定案"))))'
    valid = f'AND(COUNT($B$12,{a}7)=2,$G$10=0,{ref}$Q${tot}=0,{a}8={a}7,COUNTIF({rr(col)},">0")=COUNTIFS({rr(col)},">0",{rr("P")},">0"))'
    summary[f"{a}12"] = f'={safe(f"$B$12+SUMPRODUCT({rr(col)},{rr("P")})", valid)}'
    summary[f"{a}14"] = f'={safe(f"ROUND($B$12+({a}12-$B$12)*(1-{a}13/24),0)", f"AND(COUNT({a}12,{a}13)=2,{a}13>=1,{a}13<=12,MOD({a}13,1)=0)")}'
band(summary, 20, "G", "年級與程度覆蓋")
header(summary, 21, ["年級或分流","統甄條件",None,"本校候選班及時段",None,"尚缺的資料或替代方案",None])
for rg in ("B21:C21", "D21:E21", "F21:G21"): summary.merge_cells(rg)
for i, c in enumerate(gradeRows):
    row = 22 + i
    def one(cid):
        m = next((x for x in rows if x["code"] == cid), None)
        if not m: raise SystemExit("覆蓋班級代碼查無 " + cid)
        return f'{m["name"]} {m["timeText"] or "時段待補"}（帳面 {m["vacancies"] if m["vacancies"] is not None else "待核"} 席）'
    for x in c.get("classIds", []): one(x)  # 驗證代碼存在
    matched = c.get("slots") or "；".join(one(x) for x in c.get("classIds", []))
    summary[f"A{row}"] = c["grade"]; summary[f"A{row}"].alignment = Alignment(wrap_text=True, vertical="center")
    merge(summary, f"B{row}:C{row}", c.get("route") or "依統甄查班")
    merge(summary, f"D{row}:E{row}", matched or "待確認現班對照")
    merge(summary, f"F{row}:G{row}", c.get("issue") or "核對程度、時段和可續開安排")
    summary.row_dimensions[row].height = 56
meeting = 23 + len(gradeRows)
band(summary, meeting, "G", "逐校會議定案")
header(summary, meeting + 1, ["選定情境","上半年目標人次","七月重排日期","年底目標人次","分校負責人","總監確認人","下次檢查"])
editable(summary, f"A{meeting+2}:G{meeting+2}")
if extra.get("selectedTarget") is not None:
    summary[f"A{meeting+2}"] = extra["selectedTarget"]; summary[f"A{meeting+2}"].number_format = "0%"
for c in "CG": summary[f"{c}{meeting+2}"].number_format = "yyyy/mm/dd"
header(summary, meeting + 4, ["討論事項","優先班別",None,"執行方式",None,"負責人","完成或回看日期"])
for i, task in enumerate(["現有班補位","續任、教室與時段","升級與畢業","替代時段與需求驗證"]):
    row = meeting + 5 + i; summary[f"A{row}"] = task
    merge(summary, f"B{row}:C{row}", ""); merge(summary, f"D{row}:E{row}", "")
    editable(summary, f"B{row}:G{row}"); summary.row_dimensions[row].height = 32
band(summary, meeting + 10, "G", "來源")
for i, line in enumerate(plan["sources"]): note(summary, meeting + 11 + i, line)
cur = meeting + 11 + len(plan["sources"]) + 1
if extra.get("scenarios"):
    band(summary, cur, "G", "三個情境的課表安排"); header(summary, cur + 1, ["情境與重點","原班時段優先使用",None,None,"待確認的備選時段或處理",None,None])
    for rg in (f"B{cur+1}:D{cur+1}", f"E{cur+1}:G{cur+1}"): summary.merge_cells(rg)
    for i, sc in enumerate(extra["scenarios"]):
        r_ = cur + 2 + i; summary[f"A{r_}"] = sc[0]; summary[f"A{r_}"].alignment = Alignment(wrap_text=True, vertical="center")
        merge(summary, f"B{r_}:D{r_}", sc[1]); merge(summary, f"E{r_}:G{r_}", sc[2]); summary.row_dimensions[r_].height = 70
    cur += 2 + len(extra["scenarios"])
    for line in extra.get("scenarioNotes", []): note(summary, cur, line); cur += 1
if extra.get("remarks"):
    cur += 1; band(summary, cur, "G", "逐班標示核對與補充")
    for line in extra["remarks"]: cur += 1; note(summary, cur, line)

# ---------- 詢問配對 ----------
fmt(intake, 11, 31, [102,178,218,98,162,95,95,101,100,146,250])
band(intake, 1, "K", "新生詢問與配班")
note(intake, 2, "先查「統甄查班」，再核對同程度班級、所有上課時段和可承接安排。以分校自有詢問編號去重。")
note(intake, 3, "帳面空位以本檔快照為準。正確班級遇到時間不合或滿班，記錄可上的替代時段與後續處理。")
header(intake, 5, ["年級","卷別／分數／結果","學生可上時段","候選班代碼","班級（自動）","級別吻合","時段吻合","承接確認","帳面空位","入班判斷","詢問編號／回訪"])
editable(intake, "A6:D29"); editable(intake, "F6:H29"); editable(intake, "K6:K29")
dv = DataValidation(type="list", formula1='"符合,待確認,不符"'); intake.add_data_validation(dv)
for c in "FGH": dv.add(f"{c}6:{c}29")
for row in range(6, 30):
    intake.row_dimensions[row].height = 30
    find = f'MATCH(D{row},{rr("A")},0)'
    intake[f"E{row}"] = f'=IF(D{row}="","",IFERROR(INDEX({rr("B")},{find}),"代碼待核"))'
    intake[f"I{row}"] = f'=IF(D{row}="","",IFERROR(IF(ISNUMBER(INDEX({rr("J")},{find})),INDEX({rr("J")},{find}),""),""))'
    b = f'INDEX({rr("L")},{find})'
    intake[f"J{row}"] = f'=IF(COUNTA(A{row}:D{row})=0,"",IF(OR(D{row}="",E{row}="代碼待核"),"待指定候選班",IF(COUNT(I{row})=0,"席次待核",IF(I{row}=0,"滿班，記錄需求",IF({b}="暫停補位","暫停，先重核原班",IF(OR(F{row}="不符",G{row}="不符",H{row}="不符"),"找替代班或時段",IF(AND(F{row}="符合",G{row}="符合",H{row}="符合"),"可確認試上或報名","待核對程度或承接")))))))'
    for c in intake[f"A{row}:K{row}"][0]: c.alignment = Alignment(wrap_text=True, vertical="center")
for i, q in enumerate(extra.get("inquiries", [])):
    r = 6 + i
    for c, v in zip("ABCDFGHK", q): intake[f"{c}{r}"] = v
intake.freeze_panes = "A6"

# ---------- 統甄查班 ----------
s = placement
fmt(s, 6, 75, [185,243,180,180,185,214])
band(s, 1, "F", "2026 統一甄試分班查表")
note(s, 2, "先依年級、學習背景及英檢紀錄選卷。查表後核對分校課綱、所有上課時段、即時座位、師資與教室。")
note(s, 3, "黃色為可編輯。預填為示範小四，假設符合 Level 4 的選卷條件。")
header(s, 4, ["年級","甄試卷別","分數","適用條件","分班標準結果","本校已核對班級"])
editable(s, "A5:D5")
for c, v in zip("ABCD", ["小四", "Level 4", 80, "已核對"]): s[f"{c}5"] = v
s.row_dimensions[5].height = 45
for c in s["A5:F5"][0]: c.alignment = Alignment(wrap_text=True, vertical="center")
grades = ["小一","小二","小三","小四","小五","小六","國一","國二","國三","高一","高二","高三"]
for rng, lst in (("A5", grades), ("B5", [f"Level {i}" for i in range(1, 9)]), ("D5", ["已核對", "待確認"])):
    d = DataValidation(type="list", formula1='"' + ",".join(lst) + '"'); s.add_data_validation(d); d.add(rng)
note(s, 6, "Level 1～4 填卷面分數，Level 6～8 填聽讀總分。聽說讀寫成績用來核對符合進階卷的資格。")
note(s, 7, "第 2 頁允許正負 10 分內由教務調整。試算顯示原表分數區間，人工調整時請留依據。")
note(s, 8, "英檢系列混齡。第 4、5 頁是英檢班的考試場次目標，另查 PDF 原表。")
note(s, 9, "來源：《2026 年統一甄試卷使用說明》第 1–3 頁。")
def wrap_rows(r0, r1, ncol, h):
    for r in range(r0, r1 + 1):
        s.row_dimensions[r].height = h
        for c in range(1, ncol + 1): s.cell(row=r, column=c).alignment = Alignment(wrap_text=True, vertical="center")
band(s, 11, "F", "Level 1 至 Level 5")
header(s, 12, ["卷別","班外生條件（專業英語補習）","80 分以上","60–79 分","59 分以下", None])
for i, row in enumerate(T["lowerRules"]):
    for j, v in enumerate(row): s.cell(row=13 + i, column=1 + j, value=v)
wrap_rows(13, 17, 5, 33)
note(s, 18, "Level 5 僅供班內生升階。新生需要較高階的評量時，依適用條件選 Level 4 或 Level 6。")
note(s, 19, "背景條件重疊或原表未涵蓋時，先由教務確認用卷。")
def table(row, title, elig, extra, labels, data):
    band(s, row, "F", title); note(s, row + 1, elig); note(s, row + 2, extra); header(s, row + 3, labels)
    for i, d in enumerate(data):
        for j, v in enumerate(d): s.cell(row=row + 4 + i, column=1 + j, value=v)
    wrap_rows(row + 4, row + 10, len(labels), 36)
    for i in range(row + 4, row + 11, 2):
        for c in range(1, len(labels) + 1): s.cell(row=i, column=c).fill = fill(GRAY)
table(21, "Level 6 優階／初級", "小五～小六專業英語補習超過 4 年；考過 KET 需考聽說讀寫。國一～高三尚未取得初級英檢證照。", "國小 100–149 全屬優階下；99 以下保留 Level 4 複試或優階上的分支。", ["年級／聽讀","99 以下（含）","100–129","130–149","150 以上"], T["level6"])
table(33, "Level 7 中級", "國小百瀚初級甄試達聽說讀寫 320 或聽讀 150 以上。國一～高三初級初試通過。", "原表註明聽讀達 150 以上符合複試標準。國中與高中仍依表列班級、升級條件和教務判讀。", ["年級／聽讀","89 以下（含）","90–114","115–139","140–149","150 以上"], T["level7"])
table(45, "Level 8 中高級", "國小百瀚中級甄試達聽說讀寫 320 或聽讀 150 以上。國一～高三取得中級英檢證照。", "本卷分班僅採聽讀。", ["年級／聽讀","79 以下（含）","80–109","110–135","136–155","156 以上"], T["level8"])
def lookup_formulas(r):
    grade = f'IF(LEFT(A{r},1)="小","國小生",A{r})'
    gidx = f'MATCH(A{r},{{"小一","小二","小三","小四","小五","小六","國一","國二","國三","高一","高二","高三"}},0)'
    rules = {"Level 1": f"{gidx}<=2", "Level 2": f"{gidx}<=4", "Level 3": f"AND({gidx}>=3,{gidx}<=6)", "Level 4": f"AND({gidx}>=3,{gidx}<=6)", "Level 6": f"{gidx}>=5"}
    C = f"C{r}"
    matrix = {
     "Level 6": f"INDEX($B$25:$E$31,MATCH({grade},$A$25:$A$31,0),1+({C}>=100)+({C}>=130)+({C}>=150))",
     "Level 7": f"INDEX($B$37:$F$43,MATCH({grade},$A$37:$A$43,0),1+({C}>=90)+({C}>=115)+({C}>=140)+({C}>=150))",
     "Level 8": f"INDEX($B$49:$F$55,MATCH({grade},$A$49:$A$55,0),1+({C}>=80)+({C}>=110)+({C}>=136)+({C}>=156))"}
    formula = '"請確認卷別"'
    for n in reversed([1, 2, 3, 4, 6, 7, 8]):
        k = f"Level {n}"
        lookup = matrix.get(k, f"INDEX($C$13:$E$16,MATCH(B{r},$A$13:$A$16,0),IF({C}>=80,1,IF({C}>=60,2,3)))")
        res_ = f'IF({rules[k]},{lookup},"選卷年級待核對")' if k in rules else lookup
        formula = f'IF(B{r}="{k}",{res_},{formula})'
    s[f"E{r}"] = f'=IF(B{r}="Level 5","僅班內 P5 升 P6",IF(OR(A{r}="",B{r}="",COUNT({C})=0),"請填年級、卷別、分數",IF(OR({C}<0,MOD({C},1)<>0),"分數請填非負整數",IF(D{r}<>"已核對","先核對選卷資格",IFERROR({formula},"請確認輸入")))))'
    m = f'COUNTIF({rr("S")},E{r})'
    s[f"F{r}"] = f'=IF({m}>0,{m}&" 班級別吻合，請核對時段、座位與承接","查逐班課表的級別對照及複試條件")'
lookup_formulas(5)
samples = extra.get("lookupSamples", [])
if samples:
    band(s, 58, "F", "查表範例（情境演練，非真實學生）")
    header(s, 59, ["年級","甄試卷別","分數","適用條件","分班標準結果","本校已核對班級"])
    dvs = DataValidation(type="list", formula1='"已核對,待確認"'); s.add_data_validation(dvs)
    for i, smp in enumerate(samples):
        r = 60 + i
        for c, v in zip("ABCD", smp[:4]): s[f"{c}{r}"] = v
        lookup_formulas(r); dvs.add(f"D{r}"); s.row_dimensions[r].height = 36
        for c in s[f"A{r}:F{r}"][0]: c.alignment = Alignment(wrap_text=True, vertical="center")
    editable(s, f"A60:D{59+len(samples)}")
    note(s, 60 + len(samples), "範例只示範查表結果，分數與年資皆為假設，請用實際測評結果取代。適用條件需經教務核對。")
s.freeze_panes = "A5"

wb.save(out)
print(json.dumps({"branch": plan["branch"], "complete": plan["complete"], "workbook": os.path.abspath(out)}, ensure_ascii=False))

# 用 LibreOffice 重算並寫入公式快取值（否則預覽器／部分 App 會顯示空白）
import shutil, tempfile
if shutil.which("soffice"):
    tmp = tempfile.mkdtemp()
    subprocess.run(["soffice", "--headless", "--convert-to", "xlsx:Calc MS Excel 2007 XML", "--outdir", tmp, out], capture_output=True)
    f = os.path.join(tmp, os.path.basename(out))
    if os.path.exists(f): shutil.copyfile(f, out)
