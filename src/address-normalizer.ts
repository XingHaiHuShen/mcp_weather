export type AddressCandidate = {
  value: string;
  reason: string;
};

/**
 * 生成地址候选（用于提高中文地址解析成功率）：
 * - 原始输入优先
 * - 标点/空格规范化
 * - 去掉常见行政区/地址后缀生成候选
 * - 生成“城市 + 区县”的组合、以及城市降级
 * - 少量中文->英文映射（高频城市/区），例如 北京->Beijing、朝阳区->Chaoyang
 */
export function buildAddressCandidates(input: string): AddressCandidate[] {
  const raw = (input ?? "").trim();
  if (!raw) return [];

  const candidates: AddressCandidate[] = [];
  const seen = new Set<string>();

  const push = (value: string, reason: string) => {
    const v = value.trim();
    if (!v) return;
    if (seen.has(v)) return;
    seen.add(v);
    candidates.push({ value: v, reason });
  };

  // 1) 原始输入
  push(raw, "raw");

  // 2) 规范化标点与空格：逗号/顿号等 -> 空格
  const normalizedSpaces = raw.replace(/[，,]+/g, " ").replace(/\s+/g, " ").trim();
  if (normalizedSpaces !== raw) push(normalizedSpaces, "normalize-punctuation");

  // 3) 去掉常见后缀（尽量保守）
  const stripSuffix = (s: string) =>
    s
      .replace(
        /(特别行政区|自治区|省|市|区|县|旗|镇|乡|街道|村|路|街|巷|号|弄|楼|座|单元|室)/g,
        ""
      )
      .replace(/\s+/g, " ")
      .trim();

  const stripped = stripSuffix(normalizedSpaces);
  if (stripped && stripped !== normalizedSpaces) push(stripped, "strip-suffix");

  // 4) 简单拆分：形如 “北京市朝阳区” -> “北京市 朝阳区” -> “北京 朝阳” -> “北京”
  // 不求完美，只为生成更多可命中的候选。
  const m = normalizedSpaces.match(/^(?<city>.+?市)(?<rest>.+)$/);
  if (m?.groups?.city && m.groups.rest) {
    const city = m.groups.city.trim();
    const rest = m.groups.rest.trim();
    push(`${city} ${rest}`.replace(/\s+/g, " ").trim(), "split-city-rest");
    push(stripSuffix(`${city} ${rest}`), "split-strip-suffix");
    push(stripSuffix(city), "city-only");
  }

  // 5) 中文->英文映射（先覆盖高频；后续可扩充）
  const zh2en: Record<string, string> = {
    "北京": "Beijing",
    "北京市": "Beijing",
    "上海": "Shanghai",
    "上海市": "Shanghai",
    "广州": "Guangzhou",
    "广州市": "Guangzhou",
    "深圳": "Shenzhen",
    "深圳市": "Shenzhen",
    "杭州": "Hangzhou",
    "杭州市": "Hangzhou",
    "南京": "Nanjing",
    "南京市": "Nanjing",
    "成都": "Chengdu",
    "成都市": "Chengdu",
    "重庆": "Chongqing",
    "重庆市": "Chongqing",
    "武汉": "Wuhan",
    "武汉市": "Wuhan",

    // 北京常见区（先把你实际用到的“朝阳区”救起来）
    "朝阳区": "Chaoyang",
    "朝阳": "Chaoyang",
    "海淀区": "Haidian",
    "海淀": "Haidian",
    "东城区": "Dongcheng",
    "西城区": "Xicheng",
    "丰台区": "Fengtai",
    "通州区": "Tongzhou",
    "昌平区": "Changping",
    "大兴区": "Daxing",
  };

  const applyMapping = (s: string) => {
    let out = s;
    for (const [k, v] of Object.entries(zh2en)) {
      out = out.replaceAll(k, v);
    }
    return out;
  };

  // 关键：尽量在“去后缀之后”再做映射，减少 “Beijing市” 这种混合
  const strippedForMapping = stripSuffix(normalizedSpaces);
  const mappedClean = applyMapping(strippedForMapping);
  const mappedCleanSpaced = mappedClean.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/\s+/g, " ").trim();

  if (mappedClean && mappedClean !== normalizedSpaces) {
    push(mappedCleanSpaced.replace(/\s+/g, " ").trim(), "zh2en-mapping-clean");
  }

  // 6) 生成英文组合形式：如果形如 “Beijing Chaoyang” -> “Chaoyang, Beijing”
  const words = mappedCleanSpaced.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    const city = words[0];
    const district = words.slice(1).join(" ");
    push(`${district}, ${city}`, "comma-style");
  }

  return candidates;
}