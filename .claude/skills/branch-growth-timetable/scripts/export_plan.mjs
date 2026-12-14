// 以 model.mjs 計算逐班配置，輸出 JSON 給 build.py 使用（不需要 @oai/artifact-tool）
import fs from "node:fs/promises";
import {buildPlan} from "./model.mjs";
import {lowerRules,level6,level7,level8} from "./placement.mjs";
const data=JSON.parse(await fs.readFile(process.argv[2],"utf8"));
const plan=buildPlan(data);
process.stdout.write(JSON.stringify({plan,coverage:data.coverage??[],tables:{lowerRules,level6,level7,level8}}));
