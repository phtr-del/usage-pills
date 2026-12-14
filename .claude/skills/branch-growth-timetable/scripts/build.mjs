import fs from "node:fs/promises";
import {constants} from "node:fs";
import path from "node:path";
import os from "node:os";
import {pathToFileURL} from "node:url";
import {buildPlan} from "./model.mjs";
import {addPlacement} from "./placement.mjs";

const [inputPath,outputPath,previewPath] = process.argv.slice(2);
if(!inputPath||!outputPath||!outputPath.endsWith(".xlsx")) {
  throw new Error("用法：node build.mjs <分校.json> <結果.xlsx> [預覽資料夾]");
}
const data=JSON.parse(await fs.readFile(inputPath,"utf8"));
const plan=buildPlan(data);
const configured=process.env.BRANCH_GROWTH_ARTIFACT_MODULE;
const workbookModule = configured==="portable" ? await import("./portable-workbook.mjs") :
  configured ? await import(pathToFileURL(configured).href) :
  await import("@oai/artifact-tool").catch(error=>{
    if(error.code!=="ERR_MODULE_NOT_FOUND") throw error;
    return import("./portable-workbook.mjs");
  });
const {Workbook,SpreadsheetFile,portable}=workbookModule;

const wb=Workbook.create();
const summary=wb.worksheets.add("總監討論");
const roster=wb.worksheets.add("逐班課表");
const intake=wb.worksheets.add("詢問配對");
const placement=wb.worksheets.add("統甄查班");
const color={navy:"#173747",teal:"#006861",ink:"#183545",notes:"#496273",light:"#E8F0F4",gray:"#F3F7F8",yellow:"#FFF3CF",blue:"#1A4897",white:"#FFFFFF"};
const cell=(s,a,v)=>{s.getRange(a).values=[[v]];};
const calc=(s,a,v)=>{s.getRange(a).formulas=[[v]];};
const letter=i=>String.fromCharCode(65+i);
const rowRange=(row,last)=>"A"+row+":"+last+row;
const numberFmt="#,##0";
const ref="'逐班課表'!";
const first=6,last=first+plan.rows.length-1,tot=last+1;
const rr=col=>`${ref}$${col}$${first}:$${col}$${last}`;
const safe=(expr,check)=>`IF(${check},${expr},"")`;
function format(s,range,ws) {
  s.showGridLines=false;
  s.tabColor=color.teal;
  const f=s.getRange(range).format;
  f.font.name="Arial";
  f.font.size=11;
  f.font.color=color.ink;
  f.rowHeight=21;
  f.verticalAlignment="center";
  ws.forEach((w,i)=>{const col=letter(i);s.getRange(col+":"+col).format.columnWidthPx=w;});
}
function band(s,row,end,text) {
  const f=s.getRange(rowRange(row,end)).format;
  f.fill=color.navy;f.font.bold=true;f.font.color=color.white;f.rowHeight=row===1?38:24;
  if(row===1)f.font.size=17;
  cell(s,"A"+row,text);
}
function header(s,row,payload) {
  const range=s.getRange(rowRange(row,letter(payload.length-1)));
  range.values=[payload];
  const f=range.format;
  f.fill=color.light;f.rowHeight=31;f.wrapText=true;f.font.bold=true;f.horizontalAlignment="center";
  f.borders={insideVertical:{style:"thin",color:color.white}};
}
function note(s,row,text) {
  cell(s,"A"+row,text);
  s.getRange("A"+row).format.font.color=color.notes;
}
function editable(s,a) {
  const f=s.getRange(a).format;
  f.fill=color.yellow;f.font.color=color.blue;
}
function total(s,a) {
  const f=s.getRange(a).format;
  f.fill=color.light;f.font.bold=true;f.borders={top:{style:"thin",color:"#A1B8C3"}};
}
const mergeText=(s,a,text)=>{
  const r=s.getRange(a);r.merge();r.values=[[text]];r.format.wrapText=true;
};

format(roster,"A1:T"+(tot+3),[82,174,118,245,145,98,150,76,76,76,80,130,74,74,74,102,100,310,150,266]);
band(roster,1,"T",plan.branch+" "+plan.year+" 逐班課表");
note(roster,2,"資料日 "+plan.asOf+"。同班多日為一筆，名額以報讀人次計。黃色為各情境淨增人次，可依談定的補位分配修改。");
note(roster,3,"以現有班和空位規劃補員。師資安排另列待辦，可先受理諮詢，開課前完成排班。");
note(roster,4,"可試算上限扣除暫停補位的班，填有明確需求上限者再依該上限。");
header(roster,5,["班級代碼","現班名稱","課程類型","現有時段（全部）","級別／科目","擬規劃期師資","級別依據",
  "現有人次","滿班上限","帳面空位","可試算上限","補位狀態","情境一","情境二","情境三","每人年費","配置檢查","待核與排課備註","已核對級別","師資待辦"]);
for(const [i,r] of plan.rows.entries()) {
  const row=first+i;
  roster.getRange(`A${row}:I${row}`).values=[[r.code,r.name,r.course,r.timeText,r.placement,r.staffing,r.placementSource,r.enrolled,r.capacity]];
  roster.getRange(`K${row}:P${row}`).values=[[r.limit,r.status,...r.planned,r.annualFee]];
  calc(roster,"J"+row,`=${safe(`MAX(0,I${row}-H${row})`,`COUNT(H${row}:I${row})=2`)}`);
  calc(roster,"Q"+row,`=IF(COUNT(M${row}:O${row})<>3,"檢查輸入",IF(OR(MIN(M${row}:O${row})<0,MAX(M${row}:O${row})>K${row},M${row}>N${row},N${row}>O${row},MOD(M${row},1)>0,MOD(N${row},1)>0,MOD(O${row},1)>0),"檢查配置","符合"))`);
  const discussion=[r.followUp,r.notes].filter(Boolean).join("。");
  cell(roster,"R"+row,discussion);
  cell(roster,"S"+row,r.placementVerified?r.placement:"");
  if(r.staffingFollowUp)cell(roster,"T"+row,r.staffingFollowUp);
  const textLines=Math.max(Math.ceil(discussion.length/19),Math.ceil(r.timeText.length/32),Math.ceil(r.staffingFollowUp.length/17));
  roster.getRange(`A${row}:T${row}`).format.rowHeight=Math.max(34,12*textLines+10);
}
roster.getRange(`A${first}:T${last}`).format.wrapText=true;
roster.getRange(`H${first}:K${tot}`).setNumberFormat(numberFmt);
roster.getRange(`M${first}:P${tot}`).setNumberFormat(numberFmt);
editable(roster,`M${first}:O${last}`);
total(roster,`A${tot}:T${tot}`);
cell(roster,"A"+tot,"合計");
for(const c of ["H","I","J"])calc(roster,c+tot,`=${safe(`SUM(${c}${first}:${c}${last})`,`COUNT(${c}${first}:${c}${last})=${plan.rows.length}`)}`);
for(const c of ["K","M","N","O"])calc(roster,c+tot,`=SUM(${c}${first}:${c}${last})`);
calc(roster,"Q"+tot,`=COUNTIF(Q${first}:Q${last},"<>符合")`);
roster.freezePanes.freezeRows(5);

const coverage=Array.isArray(data.coverage)?data.coverage:[];
format(summary,"A1:G"+(55+coverage.length),[244,154,154,154,154,160,309]);
band(summary,1,"G",plan.branch+" "+plan.year+" 成長課表");
note(summary,2,"資料日 "+plan.asOf+"。目標以現有班級全數續開計算。停班、合班或新開班後重算容量與目標。");
header(summary,4,["現況與情境","現況","情境一","情境二","情境三",null,null]);
summary.getRange("A5:A15").values=[
 ["座位稼動率"],["報讀人次（情境為至少）"],["目標淨增人次"],["已配置淨增人次"],["其中程度或時段待核"],["距目標尚缺人次"],
 ["配置狀態"],["達標後年化營收（元）"],["預估達標月份"],["全年營收估算（元）"],["全年估算較公司目標（元）"]
];
note(summary,16,"年化以達標人次維持 12 個月計算。全年估算從年初線性補位至達標月底，再維持該人次。");
note(summary,17,"營收以標準年費估算，需另核對折扣、退費及成本。待確認配置完成前，估算供討論使用。");
note(summary,18,"師資待補的開班照算補位，師資行動在逐班課表。七月升級、畢業、轉班改變容量後重算。");
note(summary,19,"超額班計入現有報讀收入，補位上限為零。若要調整容量或改變現有人次，請重算各情境。");
cell(summary,"F5","  現況開班數");
cell(summary,"G5",plan.rows.length);
cell(summary,"F6","  目前可試算上限");
calc(summary,"G6",`=${ref}K${tot}`);
cell(summary,"F7","  師資有待辦的班");
calc(summary,"G7",`=COUNTA(${rr("T")})`);
cell(summary,"F8","  未指定或不續任班");
calc(summary,"G8",`=COUNTIF(${rr("F")},"未指定")+COUNTIF(${rr("F")},"不續任")`);
cell(summary,"F9","  上述班可試算席次");
calc(summary,"G9",`=SUMIF(${rr("F")},"未指定",${rr("K")})+SUMIF(${rr("F")},"不續任",${rr("K")})`);
cell(summary,"F10","  超上限班數");
cell(summary,"G10",plan.rows.filter(r=>r.enrolled!==null&&r.capacity!==null&&r.enrolled>r.capacity).length);
cell(summary,"F11","  全校滿班名額");
calc(summary,"G11",`=IF(COUNT(${ref}I${tot})=1,${ref}I${tot},"")`);
cell(summary,"F12","  帳面空位合計");
calc(summary,"G12",`=IF(COUNT(${ref}J${tot})=1,${ref}J${tot},"")`);
cell(summary,"F13","  整校淨空位");
calc(summary,"G13",`=IF(COUNT(B6,G11)=2,G11-B6,"")`);
cell(summary,"F14","  公司年度營收目標");
cell(summary,"G14",plan.revenueTarget??"待補");
cell(summary,"F15","  公司上半年比重");
cell(summary,"G15",plan.firstHalfRevenueShare??"待補");
summary.getRange("G14").setNumberFormat(numberFmt);
summary.getRange("G15").setNumberFormat("0.0%");
total(summary,"F14:G14");
calc(summary,"B5",`=${safe("B6/G11","AND(COUNT(B6,G11)=2,G11>0)")}`);
calc(summary,"B6",`=${safe(`${ref}H${tot}`,`COUNT(${ref}H${tot})=1`)}`);
calc(summary,"B12",`=${safe(`SUMPRODUCT(${rr("H")},${rr("P")})`,`AND(COUNT(B6,G11)=2,COUNTIF(${rr("H")},">0")=COUNTIFS(${rr("H")},">0",${rr("P")},">0"))`)}`);
summary.getRange("C5:E5").values=[plan.targets];
summary.getRange("C13:E13").values=[plan.months];
summary.getRange("B5:E5").setNumberFormat("0.0%");
summary.getRange("B6:E14").setNumberFormat(numberFmt);
summary.getRange("C15:E15").setNumberFormat("+#,##0;-#,##0;0");
editable(summary,"C13:E13");
total(summary,"A12:E12");
total(summary,"A14:E14");
for(const [a,column] of [["C","M"],["D","N"],["E","O"]]) {
  calc(summary,a+"6",`=${safe(`MAX($B$6,ROUNDUP(ROUND(${a}5*$G$11,9),0))`,"COUNT($B$6,$G$11)=2")}`);
  calc(summary,a+"7",`=${safe(`${a}6-$B$6`,`COUNT(${a}6)=1`)}`);
  calc(summary,a+"8",`=${ref}${column}${tot}`);
  calc(summary,a+"9",`=SUMIF(${rr("L")},"待核後可討論",${rr(column)})`);
  calc(summary,a+"10",`=${safe(`MAX(0,${a}7-${a}8)`,`COUNT(${a}7)=1`)}`);
  calc(summary,a+"11",`=IF(COUNT(${a}7)=0,"現況資料不足",IF(OR(${ref}$Q$${tot}>0,${a}8>${a}7),"請修正逐班配置",IF(${a}8<${a}7,"尚需補位方案",IF($G$10>0,"配足，超額班另核",IF(${a}9>0,"配足，部分條件待核","配足，待會議定案")))))`);
  const valid=`AND(COUNT($B$12,${a}7)=2,${ref}$Q$${tot}=0,${a}8=${a}7,COUNTIF(${rr(column)},">0")=COUNTIFS(${rr(column)},">0",${rr("P")},">0"))`;
  calc(summary,a+"12",`=${safe(`$B$12+SUMPRODUCT(${rr(column)},${rr("P")})`,valid)}`);
  calc(summary,a+"14",`=${safe(`ROUND($B$12+(${a}12-$B$12)*(1-${a}13/24),0)`,`AND(COUNT(${a}12,${a}13)=2,${a}13>=1,${a}13<=12,MOD(${a}13,1)=0)`)}`);
  calc(summary,a+"15",`=${safe(`${a}14-$G$14`,`COUNT(${a}14,$G$14)=2`)}`);
}
band(summary,20,"G","年級與程度覆蓋");
header(summary,21,["年級或分流","統甄條件",null,"本校候選班及時段",null,"尚缺的資料或替代方案",null]);
summary.getRange("B21:C21").merge();summary.getRange("D21:E21").merge();summary.getRange("F21:G21").merge();
const defaultCoverage=[
 {grade:"小四｜Level 2／3／4",route:"依專業英語補習年資選卷，再按卷別與分數配班。",issue:"先核對統甄結果與本校課程的對照。"},
 {grade:"小五～小六｜Level 3／4",route:"依年資選卷。Level 4 得 80 分以上編 P5，60–79 分編 P4。",issue:"先確認程度，再看全週時段與即時席次。"},
 {grade:"小五～小六｜Level 6",route:"符合資格且聽讀 99 以下複試 Level 4 或優階上，100–149 優階下，150 以上複試 Level 7。",issue:"逐一核對優階上、優階下與現校英檢課程。"},
 {grade:"國一～高三",route:"先按年級、英檢通過紀錄與聽讀成績查適用卷。",issue:"學年班、特班與菁班先核課綱，班名相似時仍需確認。"}
];
const gradeRows=coverage.length?coverage:defaultCoverage;
for(const [i,c] of gradeRows.entries()) {
  const row=22+i;
  const describe=id=>{
    const r=plan.rows.find(x=>x.code===id);
    if(!r)throw Error("覆蓋班級代碼查無 "+id);
    return r.name+" "+(r.timeText||"時段待補")+"（帳面 "+(r.vacancies??"待核")+" 席）";
  };
  const available=(c.classIds??[]).map(describe).join("；");
  const review=(c.reviewClassIds??[]).map(describe);
  const shown=[available,review.length?"現班級別待核\n"+review.join("\n"):""].filter(Boolean).join("\n")||
    "請分校確認哪一班對應甄試級別";
  cell(summary,"A"+row,c.grade);
  mergeText(summary,`B${row}:C${row}`,c.route||"依統甄查班");
  mergeText(summary,`D${row}:E${row}`,shown);
  mergeText(summary,`F${row}:G${row}`,c.issue||"核對程度、時段和可續開安排");
  const lines=shown.split("\n").reduce((n,part)=>n+Math.max(1,Math.ceil(part.length/24)),0);
  summary.getRange(rowRange(row,"G")).format.rowHeight=Math.max(56,lines*12+10);
  summary.getRange("A"+row).format.wrapText=true;
}
const meeting=23+gradeRows.length;
band(summary,meeting,"G","逐校會議定案");
header(summary,meeting+1,["選定情境","上半年目標人次","七月重排日期","年底目標人次","分校負責人","總監確認人","下次檢查"]);
editable(summary,rowRange(meeting+2,"G"));
for(const c of ["C","G"])summary.getRange(c+(meeting+2)).setNumberFormat("yyyy/mm/dd");
summary.getRange(rowRange(meeting+2,"G")).format.rowHeight=27;
header(summary,meeting+4,["討論事項","優先班別",null,"執行方式",null,"負責人","完成或回看日期"]);
for(const [i,task] of ["現有班補位","續任、教室與時段","升級與畢業","替代時段與需求驗證"].entries()) {
  const row=meeting+5+i;
  cell(summary,"A"+row,task);
  mergeText(summary,`B${row}:C${row}`,"");
  mergeText(summary,`D${row}:E${row}`,"");
  editable(summary,`B${row}:G${row}`);
  summary.getRange(rowRange(row,"G")).format.rowHeight=32;
}
band(summary,meeting+10,"G","來源");
plan.sources.forEach((line,i)=>note(summary,meeting+11+i,line));

format(intake,"A1:K31",[102,178,218,98,162,95,95,101,100,146,250]);
band(intake,1,"K","新生詢問與配班");
note(intake,2,"先查「統甄查班」，核對程度與所有上課時段。師資待補的候選班可先登記需求，另追蹤師資安排。");
note(intake,3,"帳面空位以本檔快照為準。正確班級遇到時間不合或滿班，記錄可上的替代時段與後續處理。");
header(intake,5,["年級","卷別／分數／結果","學生可上時段","候選班代碼","班級（自動）","級別吻合","時段吻合","師資安排","帳面空位","入班判斷","詢問編號／回訪"]);
editable(intake,"A6:D29");editable(intake,"F6:H29");editable(intake,"K6:K29");
intake.getRange("A6:K29").format.rowHeight=30;
intake.getRange("A6:K29").format.wrapText=true;
for(const c of ["F","G"])intake.getRange(c+"6:"+c+"29").dataValidation={rule:{type:"list",values:["符合","待確認","不符"]}};
intake.getRange("H6:H29").dataValidation={rule:{type:"list",values:["已確認","待補","待核對"]}};
for(let row=6;row<=29;row++) {
  const find=`MATCH(D${row},${rr("A")},0)`;
  calc(intake,"E"+row,`=IF(D${row}="","",IFERROR(INDEX(${rr("B")},${find}),"代碼待核"))`);
  calc(intake,"I"+row,`=IF(D${row}="","",IFERROR(IF(ISNUMBER(INDEX(${rr("J")},${find})),INDEX(${rr("J")},${find}),""),""))`);
  const band=`INDEX(${rr("L")},${find})`;
  calc(intake,"J"+row,`=IF(COUNTA(A${row}:D${row})=0,"",IF(OR(D${row}="",E${row}="代碼待核"),"待指定候選班",IF(COUNT(I${row})=0,"席次待核",IF(I${row}=0,"滿班，記錄需求",IF(${band}="暫停補位","暫停，先重核原班",IF(OR(F${row}="不符",G${row}="不符"),"找替代班或時段",IF(AND(F${row}="符合",G${row}="符合"),IF(H${row}="已確認","可確認試上或報名","可先登記，師資待補"),"待核對程度或時段")))))))`);
}
intake.freezePanes.freezeRows(5);
addPlacement({s:placement,format,note,band,header,editable,calc,verifiedLevels:rr("S"),color});

if(!portable) {
  wb.recalculate();
  const errors=await wb.inspect({kind:"match",searchTerm:"#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A|#NUM!|#NULL!|#SPILL!|#CALC!",options:{useRegex:true,maxResults:10}});
  if((errors.ndjson??"").split("\n").some(line=>line&&JSON.parse(line).kind==="match"))throw Error(errors.ndjson);
}
if(previewPath&&!portable) {
  await fs.mkdir(previewPath,{recursive:true});
  for(const [s,range,label] of [[summary,`A1:G${meeting+2}`,"summary"],[roster,"A1:T"+Math.min(last,12),"roster"],[intake,"A1:K11","intake"],[placement,"A1:F19","placement"]]) {
    const bytes=await (await wb.render({sheetName:s.name,range,scale:1,format:"png"})).arrayBuffer();
    await fs.writeFile(path.join(previewPath,label+".png"),new Uint8Array(bytes));
  }
}
const temp=await fs.mkdtemp(path.join(os.tmpdir(),"branch-growth-"));
try {
  await fs.mkdir(path.dirname(path.resolve(outputPath)),{recursive:true});
  const file=path.join(temp,"branch-growth.xlsx");
  await (await SpreadsheetFile.exportXlsx(wb)).save(file);
  await fs.copyFile(file,outputPath,constants.COPYFILE_EXCL);
} finally {
  await fs.rm(temp,{recursive:true,force:true});
}
console.log(JSON.stringify({branch:plan.branch,complete:plan.complete,workbook:path.resolve(outputPath),rendered:!portable,
  verification:portable?"請用 Excel 開啟重算以確認金額與公式。":undefined}));

