import {spawnSync} from "node:child_process";
import {fileURLToPath} from "node:url";

export const portable = true;

function range(sheet, address) {
  const push=(type,value)=>sheet.ops.push({type,address,value});
  const recordStyle=(prefix="")=>new Proxy({}, {
    get(_target,key) { return key==="font"?recordStyle("font."):undefined; },
    set(_target,key,value) { push("style",{key:prefix+key,value}); return true; }
  });
  return {
    set values(v){push("values",v);},set formulas(v){push("formulas",v);},
    set dataValidation(v){push("validation",v);},
    format:recordStyle(),setNumberFormat(v){push("numberFormat",v);},merge(){push("merge",null);}
  };
}
export const Workbook={create(){
  const sheets=[];
  return {sheets,worksheets:{add(name){
    const sheet={name,ops:[],getRange(address){return range(sheet,address);},
      freezePanes:{freezeRows(rows){sheet.freezeRows=rows;}}};
    sheets.push(sheet);
    return sheet;
  }}};
}};
export const SpreadsheetFile={async exportXlsx(wb){
  return {async save(file){
    const script=fileURLToPath(new URL("./render-xlsx.py",import.meta.url));
    const python=process.env.BRANCH_GROWTH_PYTHON||(process.platform==="win32"?"py":"python3");
    const result=spawnSync(python,[script,file],{input:JSON.stringify(wb.sheets),encoding:"utf8",maxBuffer:2_000_000});
    if(result.status!==0) throw Error(result.stderr?.trim()||result.error?.message||"Excel 輸出失敗");
  }};
}};

