/**
 * 技能词汇归一化与中英映射服务 - F24
 * 提供轻量级的词典归一化，支持货代/跨境物流行业主流 skillset
 */

import logger from '../logger';

// 预设小词典：中英映射与同义词
// 结构：{ [key: 规范词]: string[] (包含别名、中英翻译) }
const SKILL_DICTIONARY: Record<string, string[]> = {
  // --- 货代/跨境物流相关 (Freight Forwarding & Logistics) ---
  'freight_forwarding': ['货代', '货运代理', 'freight forwarding', 'forwarding', 'international forwarding'],
  'cross_border_logistics': ['跨境物流', 'cross-border logistics', 'crossborder logistics', 'cross border logistics'],
  'supply_chain_management': ['供应链管理', 'supply chain management', 'scm', 'supply chain'],
  'customs_clearance': ['报关', '报检', 'customs clearance', 'customs broker', 'customs declaration', 'inspection'],
  'warehouse_management': ['仓储管理', 'warehouse management', 'warehouse operations', 'warehousing', 'wms'],
  'inventory_control': ['库存管理', 'inventory control', 'inventory management'],
  'last_mile_delivery': ['最后一公里', '末端配送', 'last mile delivery', 'last-mile delivery', 'delivery service'],
  'bill_of_lading': ['提单', 'bill of lading', 'b/l', 'bol'],
  'booking': ['订舱', 'booking service', 'space booking'],
  'trailer': ['拖车', '集卡', 'trucking', 'drayage', 'trailer'],
  'cold_chain': ['冷链', 'cold chain', 'refrigerated logistics'],
  'international_trade': ['国际贸易', 'international trade', 'foreign trade', 'global trade'],
  'incoterms': ['贸易术语', 'incoterms', 'fob', 'cif', 'exw', 'ddp', 'ddu'],
  'fcl_lcl': ['整箱', '拼箱', 'fcl', 'lcl', 'full container load', 'less than container load'],
  'air_freight': ['空运', 'air freight', 'air cargo', 'air shipping'],
  'sea_freight': ['海运', 'ocean freight', 'sea freight', 'shipping', 'ocean shipping'],
  'railway_freight': ['铁运', '铁路运输', 'railway freight', 'rail cargo', 'train transport'],
  'e_commerce_logistics': ['电商物流', 'e-commerce logistics', 'ecommerce logistics'],
  'fba': ['fba', 'fulfillment by amazon', '亚马逊代发货', 'amazon fulfillment'],
  'tms': ['tms', 'transportation management system', '运输管理系统'],
  'erp': ['erp', 'enterprise resource planning', '企业资源计划'],
  'multimodal_transport': ['多式联运', 'multimodal transport', 'intermodal', 'combined transport'],
  'carrier_management': ['船公司', '航司', 'carrier management', 'liner', 'carrier relation'],
  'nvocc': ['无船承运人', 'nvocc', 'non-vessel operating common carrier'],
  'container_operations': ['集装箱', '集装箱管理', 'container operations', 'container tracking', 'teu'],
  'bonded_warehouse': ['保税仓', '保税物流', 'bonded warehouse', 'bonded logistics', 'free trade zone', 'ftz'],
  'cross_docking': ['越库', 'cross-docking', 'cross docking'],
  'track_trace': ['全程追踪', '货物追踪', 'track and trace', 'visibility', 'tracking'],
  'cargo_insurance': ['货运保险', 'cargo insurance', 'marine insurance', 'transport insurance'],
  'third_party_logistics': ['3pl', '4pl', '第三方物流', '第四方物流', 'logistics service provider', 'lsp'],
  'dangerous_goods': ['危险品', 'dg', 'dangerous goods', 'hazmat'],
  'project_logistics': ['项目物流', '特种物流', 'project logistics', 'heavy lift', 'oversized cargo'],
  'logistics_optimization': ['物流优化', '路径规划', 'supply chain optimization', 'route planning', 'network design'],

  // --- 通用技术技能示例 (Tech Skills) ---
  'frontend': ['前端', 'web前端', 'frontend', 'front-end', 'front end', 'client-side'],
  'backend': ['后端', 'backend', 'back-end', 'back end', 'server-side'],
  'machine_learning': ['机器学习', 'machine learning', 'ml', 'ai', 'artificial intelligence'],
  'data_analysis': ['数据分析', 'data analysis', 'data analytics', 'data science'],
  'java': ['java', 'jdk', 'j2ee'],
  'python': ['python', 'py'],
  'javascript': ['javascript', 'js', 'node.js', 'nodejs', 'react', 'vue', 'typescript', 'ts'],
};

// 反向索引：{ [alias]: 规范词 }
const ALIAS_TO_CANONICAL: Record<string, string> = {};

// 初始化反向索引
Object.entries(SKILL_DICTIONARY).forEach(([canonical, aliases]) => {
  aliases.forEach(alias => {
    ALIAS_TO_CANONICAL[normalizeText(alias)] = canonical;
  });
});

/**
 * 文本规范化：小写、去空格、移除特殊符号（但保留 c++/node.js 等关键符号的语义）
 */
export function normalizeText(text: string): string {
  if (!text) return '';
  return text
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ') // 多个空格合并
    .replace(/[,\.\-\/_]/g, ''); // 移除常见分隔符（注意：这可能影响 node.js -> nodejs）
}

/**
 * 获取别名展开集合
 * 输入一个技能词，返回该词及其所有同义词（包含中英）
 */
export function expandSkillAliases(skill: string): Set<string> {
  const normalized = normalizeText(skill);
  const result = new Set<string>();
  
  if (!normalized) return result;
  
  result.add(normalized);
  
  const canonical = ALIAS_TO_CANONICAL[normalized];
  if (canonical && SKILL_DICTIONARY[canonical]) {
    SKILL_DICTIONARY[canonical].forEach(alias => {
      result.add(normalizeText(alias));
    });
  }
  
  return result;
}

/**
 * 计算两个技能词是否匹配（支持别名）
 */
export function isSkillMatch(jdSkill: string, resumeSkill: string): boolean {
  const jdExpanded = expandSkillAliases(jdSkill);
  const resumeNormalized = normalizeText(resumeSkill);
  
  // 如果 JD 展开集合包含简历词，则匹配
  if (jdExpanded.has(resumeNormalized)) return true;
  
  // 反向检查：简历词展开集合是否包含 JD 词
  const resumeExpanded = expandSkillAliases(resumeSkill);
  const jdNormalized = normalizeText(jdSkill);
  
  return resumeExpanded.has(jdNormalized);
}

/**
 * 计算技能集合的交集命中情况
 */
export function matchSkillSets(
  jdSkills: string[], 
  resumeSkills: string[]
): { matched: string[], missing: string[] } {
  const matched: string[] = [];
  const missing: string[] = [];
  
  const normalizedResumeSkills = resumeSkills.map(s => normalizeText(s));
  
  jdSkills.forEach(js => {
    let isHit = false;
    for (const rs of resumeSkills) {
      if (isSkillMatch(js, rs)) {
        isHit = true;
        matched.push(`${js} (匹配: ${rs})`);
        break;
      }
    }
    if (!isHit) {
      missing.push(js);
    }
  });
  
  return { matched, missing };
}
