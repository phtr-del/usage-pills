// Numbers shared by the Excel builder and the branch validation step.
export const DEFAULT_TARGETS = [0.65, 0.75, 0.85];
const readinessOrder = ["可優先討論", "待核後可討論"];
const isWhole = n => Number.isSafeInteger(n) && n >= 0;
const isPresent = x => x !== null && x !== undefined;
const sum = (xs) => xs.reduce((total,n)=>total+n,0);
const validTime = s => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s);
const week = new Set(["一","二","三","四","五","六","日"]);
const terms = new Set(["已確認","有意願","待確認","未指定","不續任"]);
const staffActions = {
  "已確認":"",
  "有意願":"確認續任與排班",
  "待確認":"確認任課或排替代老師",
  "未指定":"指定任課老師",
  "不續任":"安排替代老師與原生交接"
};
const issues = (code,message) => { throw new Error(code+" "+message); };

function classRecord(row) {
  const code=String(row.id??"").trim();
  if (!code || !row.name?.trim()) issues(code||"班級","缺少班級代碼或班名");
  for(const [key,min] of [["enrolled",0],["capacity",1],["demandCap",0]]) {
    const val=row[key];
    if (isPresent(val) && (!isWhole(val) || val<min)) issues(code,key+" 格式錯誤");
  }
  if (isPresent(row.annualFee) && (typeof row.annualFee!=="number" || !Number.isFinite(row.annualFee) || row.annualFee<=0)) {
    issues(code,"annualFee 必須為正數或留空");
  }
  const sessions=row.sessions??[];
  if (!Array.isArray(sessions)) issues(code,"sessions 必須為陣列");
  for(const {day,start,end} of sessions) {
    if(!week.has(day)||!validTime(start)||!validTime(end)||start>=end) issues(code,"上課時段格式錯誤");
  }
  const slotsByDay = sessions.map(s=>s.day+" "+s.start+" "+s.end);
  if(new Set(slotsByDay).size!==slotsByDay.length) issues(code,"重複的上課時段");
  const staffing=row.staffing??"待確認";
  if (!terms.has(staffing)) issues(code,"師資狀態格式錯誤");
  const missing = !isPresent(row.enrolled)||!isPresent(row.capacity);
  const over = !missing && row.enrolled>row.capacity;
  const vacancies = missing ? null : Math.max(0,row.capacity-row.enrolled);
  const blocks = [
    missing ? "現況人次或上限缺漏" : "",
    over ? "現有人次超過上限" : "",
    sessions.length===0 ? "上課星期與時段待補" : "",
    row.holdReason?.trim() || "",
  ].filter(Boolean);
  const placement=row.placement?.trim() || "";
  const placementVerified=row.placementVerified===true && !!placement && !!row.placementSource?.trim();
  const confirmed = placementVerified && row.scheduleVerified===true;
  const status=blocks.length || vacancies===0 ? "暫停補位" : confirmed ? readinessOrder[0] : readinessOrder[1];
  const followUp=blocks.length ? blocks.join("、") :
    vacancies===0 ? "現有班已滿" : [
      !placementVerified ? "核對程度／科目" : "",
      row.scheduleVerified!==true ? "核對全部時段／教室" : "",
      !isPresent(row.demandCap) ? "補位數為席次試算，需求待核" : ""
    ].filter(Boolean).join("、");
  return {
    code,name:row.name.trim(),course:row.course??"",enrolled:row.enrolled??null,capacity:row.capacity??null,
    vacancies,annualFee:row.annualFee??null,
    placement,placementVerified,placementSource:row.placementSource??"",staffing,status,followUp,
    staffingFollowUp:[staffActions[staffing],row.staffingFollowUp?.trim()].filter(Boolean).join("、"),
    timeText:sessions.map(s=>"週"+s.day+" "+s.start+"–"+s.end).join(" ／ "),
    limit:status==="暫停補位"?0:Math.min(vacancies,row.demandCap??vacancies),
    demandCap:row.demandCap??null, notes:row.notes??"", proposals:row.proposals
  };
}

function autoAllocate(rows, needs) {
  const counts=rows.map(()=>0);
  return needs.map(need=>{
    let remaining=need-sum(counts);
    for(const band of readinessOrder) {
      // Increase the share of seats filled within each readiness band, preserving allocations as targets rise.
      while(remaining>0) {
        let best=-1;
        for(let i=0;i<rows.length;i++) {
          const row=rows[i];
          if(row.status!==band||counts[i]>=row.limit)continue;
          if(best<0||(counts[i]+1)*rows[best].limit<(counts[best]+1)*row.limit)best=i;
        }
        if(best<0)break;
        counts[best]++;
        remaining--;
      }
    }
    return [...counts];
  });
}

export function buildPlan(input) {
  if(typeof input.branch!=="string"||!input.branch.trim()) issues("資料","缺少分校名稱");
  if(!Number.isSafeInteger(input.year)||input.year<1900) issues("資料","缺少規劃年度");
  if(!/^\d{4}-\d{2}-\d{2}$/.test(input.asOf??"")) issues("資料","需要資料日期 YYYY-MM-DD");
  if(!Array.isArray(input.sources)||input.sources.length<1||input.sources.some(src=>typeof src!=="string"||!src.trim())) issues("資料","請列出來源檔案與版本");
  if(!Array.isArray(input.classes)||input.classes.length===0) issues("資料","至少需要一班");
  const targets=input.targets??DEFAULT_TARGETS;
  if(!Array.isArray(targets)||targets.length!==3||targets.some((n,i)=>!Number.isFinite(n)||n<=0||n>1||(i>0&&n<=targets[i-1]))) issues("資料","請提供三個遞增目標率，範圍大於 0 且不超過 1");
  const months=input.achievementMonths??[12,12,12];
  if(!Array.isArray(months)||months.length!==3||months.some(m=>!isWhole(m)||m<1||m>12)) issues("資料","達標月必須是 1–12");
  const revenueTarget=input.revenueTarget??null;
  if(revenueTarget!==null && (!isWhole(revenueTarget)||revenueTarget===0)) issues("資料","公司年度營收目標必須為正整數或留空");
  const firstHalfRevenueShare=input.firstHalfRevenueShare??null;
  if(firstHalfRevenueShare!==null && (!Number.isFinite(firstHalfRevenueShare)||firstHalfRevenueShare<0||firstHalfRevenueShare>1)) {
    issues("資料","上半年營收比重必須為 0 到 1 的數值或留空");
  }
  const rows=input.classes.map(classRecord);
  if(new Set(rows.map(r=>r.code)).size!==rows.length) issues("班級","代碼重複，請用同名班的時段或原始識別碼區分");
  const complete=rows.every(row=>row.vacancies!==null);
  const occupied=complete?sum(rows.map(r=>r.enrolled)):null;
  const capacity=complete?sum(rows.map(r=>r.capacity)):null;
  const needs=targets.map(t=>complete?Math.max(0,Math.ceil(Math.round(t*capacity*1e9)/1e9)-occupied):0);
  const manual=rows.some(r=>isPresent(r.proposals));
  let plan=autoAllocate(rows,needs);
  if(manual) {
    for(const r of rows) {
      const scores=r.proposals??[0,0,0];
      if(!Array.isArray(scores)||scores.length!==3||scores.some((a,i)=>!isWhole(a)||a>r.limit||(i>0&&a<scores[i-1]))) issues(r.code,"覆核配置須遞增、整數且不超出本班可試算名額");
    }
    plan=targets.map((_,i)=>rows.map(r=>(r.proposals??[0,0,0])[i]));
    if(complete) plan.forEach((counts,i)=>{if(sum(counts)>needs[i])issues("配置","情境 "+(i+1)+" 配置超過目標淨增");});
  }
  rows.forEach((r,i)=>{r.planned=plan.map(counts=>counts[i]);});
  return {branch:input.branch.trim(),year:input.year,asOf:input.asOf,sources:input.sources,targets,months,rows,complete,revenueTarget,firstHalfRevenueShare};
}

