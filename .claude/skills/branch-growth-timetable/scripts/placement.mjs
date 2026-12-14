export const lowerRules = [
  ["Level 1","小一～小二，專業英語補習 1 年以內","P2","P1","複試 Starter 卷"],
  ["Level 2","小一～小二超過 1 年；或小三～小四 2 年以內","P3","P2","P1 或複試 Level 1"],
  ["Level 3","小三～小四超過 2 年；或小五～小六 1 至 2 年","P4","P3","P2 或複試 Level 2"],
  ["Level 4","小三～小四超過 3 年；或小五～小六 2 至 3 年","P5","P4","P3 或複試 Level 3"],
  ["Level 5","僅班內 P5 升 P6；達 80 分通過升階","僅班內升階","僅班內升階","僅班內升階"]
];
export const level6 = [
  ["國小生","複試 Level 4 或優階上","優階下","優階下","複試 Level 7"],
  ["國一","國一準特或 EM1","國一特 C","國一特 B","國一特 A／複試 Level 7"],
  ["國二","EM1","國二準特","國二特 C（＝國一特 B）","國二特 B（＝國一菁 B）／複試 Level 7"],
  ["國三","EM1","國三準特","國三特 C（＝國二特 B）","國三特 B／複試 Level 7"],
  ["高一","EM1","EM1","EM1","高一 B／複試 Level 7"],
  ["高二","EM1","EM1","EM1","複試 Level 7"],
  ["高三","EM1","EM1","EM1","複試 Level 7"]
];
export const level7 = [
  ["國小生","複試 Level 6","中級養成","中級初試攻略","中級複試達陣","複試 Level 8"],
  ["國一","國一特 A","國一菁 B（＝國二特 B）","國一菁 A（＝國二特 A）","國二菁 B（＝國三特 B）","國二菁 A（＝國三特 A）"],
  ["國二","國二特 B","國二特 A","國二菁 B（＝國三特 B）","國二菁 A（＝國三特 A）","國三菁 B（＝高一 B）"],
  ["國三","國二特 A","國二菁 B（＝國三特 B）","國二菁 A（＝國三特 A）","國三菁 B（＝高一 B）","國三菁 A（＝高一 A）"],
  ["高一","EM1／高一 B","高一 B","高一 A","高一菁","複試 Level 8"],
  ["高二","EM1","EM1","高二 B","高二 A","高二菁"],
  ["高三","EM1／高三 B","EM1","EM1","高三 B","高三 A"]
];
export const level8 = [
  ["國小生","中級攻略／達陣","中高養成","中高攻略","中高達陣","SAT 以上課程"],
  ["國一","國二菁 B（＝國三特 B）","國二菁 A（＝國三特 A）","國三菁 B（＝高一 B）","高一菁","高二菁"],
  ["國二","國二菁 A（＝國三特 A）","國三菁 B（＝高一 B）","高一菁","高二菁","高三菁"],
  ["國三","國三菁 B（＝高一 B）","高一菁","高二菁","高三菁","高三菁／特殊需求 EM1"],
  ["高一","高一菁","高二菁","高三菁","高三菁／特殊需求 EM1","高三菁／特殊需求 EM1"],
  ["高二","高二菁","高三菁","高三菁／特殊需求 EM1","高三菁／特殊需求 EM1","高三菁／特殊需求 EM1"],
  ["高三","高三菁","高三菁／特殊需求 EM1","高三菁／特殊需求 EM1","高三菁／特殊需求 EM1","高三菁／特殊需求 EM1"]
];

export function addPlacement({s, format, note, band, header, editable, calc, verifiedLevels, color}) {
  const r=addr=>s.getRange(addr);
  format(s,"A1:F57",[185,243,180,180,185,214]);
  band(s,1,"F","2026 統一甄試分班查表");
  note(s,2,"先依年級、學習背景及英檢紀錄選卷。查表後核對分校課綱、所有上課時段、即時座位、師資與教室。");
  note(s,3,"黃色為可編輯。預填為示範小四，假設符合 Level 4 的選卷條件。");
  header(s,4,["年級","甄試卷別","分數","適用條件","分班標準結果","本校已核對班級"]);
  editable(s,"A5:D5");
  r("A5:D5").values=[["小四","Level 4",80,"已核對"]];
  r("A5:F5").format.rowHeight=45;
  r("A5:F5").format.wrapText=true;
  const grades=["小一","小二","小三","小四","小五","小六","國一","國二","國三","高一","高二","高三"];
  r("A5").dataValidation={rule:{type:"list",values:grades}};
  r("B5").dataValidation={rule:{type:"list",values:grades.slice(0,8).map((_,i)=>"Level "+(i+1))}};
  r("D5").dataValidation={rule:{type:"list",values:["已核對","待確認"]}};
  note(s,6,"Level 1～4 填卷面分數，Level 6～8 填聽讀總分。聽說讀寫成績用來核對符合進階卷的資格。");
  note(s,7,"第 2 頁允許正負 10 分內由教務調整。試算顯示原表分數區間，人工調整時請留依據。");
  note(s,8,"英檢系列混齡。第 4、5 頁是英檢班的考試場次目標，另查 PDF 原表。");
  note(s,9,"來源：《2026 年統一甄試卷使用說明》第 1–3 頁。");

  band(s,11,"F","Level 1 至 Level 5");
  header(s,12,["卷別","班外生條件（專業英語補習）","80 分以上","60–79 分","59 分以下",null]);
  r("A13:E17").values=lowerRules;
  r("A13:E17").format.rowHeight=33;
  r("A13:E17").format.wrapText=true;
  note(s,18,"Level 5 僅供班內生升階。新生需要較高階的評量時，依適用條件選 Level 4 或 Level 6。");
  note(s,19,"背景條件重疊或原表未涵蓋時，先由教務確認用卷。");

  function table({row,title,eligibility,extra,labels,data}) {
    band(s,row,"F",title);
    note(s,row+1,eligibility);
    note(s,row+2,extra);
    header(s,row+3,labels);
    const cols=String.fromCharCode(64+labels.length);
    const target=r("A"+(row+4)+":"+cols+(row+10));
    target.values=data;
    target.format.rowHeight=36;
    target.format.wrapText=true;
    for(let i=row+4;i<=row+10;i+=2)r("A"+i+":"+cols+i).format.fill=color.gray;
  }
  table({row:21,title:"Level 6 優階／初級",eligibility:"小五～小六專業英語補習超過 4 年；考過 KET 需考聽說讀寫。國一～高三尚未取得初級英檢證照。",
    extra:"國小 100–149 全屬優階下；99 以下保留 Level 4 複試或優階上的分支。",
    labels:["年級／聽讀","99 以下（含）","100–129","130–149","150 以上"],data:level6});
  table({row:33,title:"Level 7 中級",eligibility:"國小百瀚初級甄試達聽說讀寫 320 或聽讀 150 以上。國一～高三初級初試通過。",
    extra:"原表註明聽讀達 150 以上符合複試標準。國中與高中仍依表列班級、升級條件和教務判讀。",
    labels:["年級／聽讀","89 以下（含）","90–114","115–139","140–149","150 以上"],data:level7});
  table({row:45,title:"Level 8 中高級",eligibility:"國小百瀚中級甄試達聽說讀寫 320 或聽讀 150 以上。國一～高三取得中級英檢證照。",
    extra:"本卷分班僅採聽讀。",
    labels:["年級／聽讀","79 以下（含）","80–109","110–135","136–155","156 以上"],data:level8});

  const grade='IF(LEFT(A5,1)="小","國小生",A5)';
  const gradeIdx='MATCH(A5,{"小一","小二","小三","小四","小五","小六","國一","國二","國三","高一","高二","高三"},0)';
  const gradeRules={
    "Level 1":`${gradeIdx}<=2`, "Level 2":`${gradeIdx}<=4`,
    "Level 3":`AND(${gradeIdx}>=3,${gradeIdx}<=6)`, "Level 4":`AND(${gradeIdx}>=3,${gradeIdx}<=6)`,
    "Level 6":`${gradeIdx}>=5`
  };
  const matrix={
    "Level 6":`INDEX(B25:E31,MATCH(${grade},A25:A31,0),1+(C5>=100)+(C5>=130)+(C5>=150))`,
    "Level 7":`INDEX(B37:F43,MATCH(${grade},A37:A43,0),1+(C5>=90)+(C5>=115)+(C5>=140)+(C5>=150))`,
    "Level 8":`INDEX(B49:F55,MATCH(${grade},A49:A55,0),1+(C5>=80)+(C5>=110)+(C5>=136)+(C5>=156))`
  };
  const levels=[1,2,3,4,6,7,8];
  const formula=levels.reduceRight((next,n)=>{
    const key="Level "+n;
    const lookup=matrix[key]??`INDEX(C13:E16,MATCH(B5,A13:A16,0),IF(C5>=80,1,IF(C5>=60,2,3)))`;
    const result=gradeRules[key]?`IF(${gradeRules[key]},${lookup},"選卷年級待核對")`:lookup;
    return `IF(B5="${key}",${result},${next})`;
  },'"請確認卷別"');
  calc(s,"E5",`=IF(B5="Level 5","僅班內 P5 升 P6",IF(OR(A5="",B5="",COUNT(C5)=0),"請填年級、卷別、分數",IF(OR(C5<0,MOD(C5,1)<>0),"分數請填非負整數",IF(D5<>"已核對","先核對選卷資格",IFERROR(${formula},"請確認輸入")))))`);
  const matches=`COUNTIF(${verifiedLevels},E5)`;
  calc(s,"F5",`=IF(${matches}>0,${matches}&" 班級別吻合，請核對時段、座位與承接","查逐班課表的級別對照及複試條件")`);
  s.freezePanes.freezeRows(4);
}

