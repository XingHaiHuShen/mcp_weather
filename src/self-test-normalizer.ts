import { buildAddressCandidates } from "./address-normalizer.js";

const samples = [
  "北京市朝阳区",
  "北京",
  "上海市浦东新区",
  "杭州市西湖区",
  "Chaoyang, Beijing",
  "Beijing"
];

for (const s of samples) {
  const cands = buildAddressCandidates(s);
  console.log("====", s, "====");
  for (const c of cands) {
    console.log(`- ${c.value}  [${c.reason}]`);
  }
}