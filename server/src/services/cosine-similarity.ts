/**
 * 轻量级余弦相似度服务（F24 可选项）
 *
 * 设计目标：
 * - 纯 TypeScript 实现（无 native 依赖），保证 Electron `.dmg` 可打包
 * - 支持中英混合文本
 * - 基于 TF-IDF + Cosine 的轻量语义近似评分
 */

import { expandSkillAliases, normalizeText } from './skill-norm';

export interface CosineSimilarityResult {
  score: number; // 0-100
  cosine: number; // 0-1
  overlapTerms: string[];
  jdTermCount: number;
  resumeTermCount: number;
}

const EN_STOPWORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'to', 'of', 'in', 'on', 'for', 'with',
  'at', 'by', 'is', 'are', 'be', 'as', 'from', 'that', 'this', 'it',
  'we', 'you', 'our', 'your', 'will', 'can',
]);

function isCjkSegment(input: string): boolean {
  return /[\u4e00-\u9fff]/.test(input);
}

function collectEnglishTerms(text: string): string[] {
  const words = (text.match(/[a-z0-9+#]+/g) || []).filter(Boolean);
  const terms: string[] = [];

  for (let i = 0; i < words.length; i++) {
    terms.push(words[i]);
    if (i + 1 < words.length) terms.push(`${words[i]} ${words[i + 1]}`);
    if (i + 2 < words.length) terms.push(`${words[i]} ${words[i + 1]} ${words[i + 2]}`);
  }

  return terms;
}

function collectChineseTerms(text: string): string[] {
  const segments = text.match(/[\u4e00-\u9fff]{2,}/g) || [];
  const terms: string[] = [];

  for (const seg of segments) {
    terms.push(seg);
    // 增加 2-gram，提升短词命中能力
    for (let i = 0; i < seg.length - 1; i++) {
      terms.push(seg.slice(i, i + 2));
    }
  }

  return terms;
}

function shouldKeepTerm(term: string): boolean {
  if (!term) return false;
  if (EN_STOPWORDS.has(term)) return false;
  if (!isCjkSegment(term) && term.length < 2) return false;
  return true;
}

/**
 * 提取并扩展中英混合 term 集合（去重）
 */
export function extractExpandedTerms(text: string): string[] {
  const safe = String(text || '').toLowerCase();
  if (!safe.trim()) return [];

  const baseTerms = [
    ...collectEnglishTerms(safe),
    ...collectChineseTerms(safe),
  ];

  const expanded = new Set<string>();
  for (const raw of baseTerms) {
    const normalized = normalizeText(raw);
    if (!shouldKeepTerm(normalized)) continue;
    expanded.add(normalized);

    // 使用现有中英词典做别名扩展，实现跨语言桥接
    const aliases = expandSkillAliases(raw);
    for (const alias of aliases) {
      if (shouldKeepTerm(alias)) expanded.add(alias);
    }
  }

  return [...expanded];
}

function toTfMap(terms: string[]): Map<string, number> {
  const tf = new Map<string, number>();
  if (terms.length === 0) return tf;
  for (const term of terms) tf.set(term, (tf.get(term) || 0) + 1);
  const total = terms.length;
  for (const [term, count] of tf.entries()) tf.set(term, count / total);
  return tf;
}

function buildIdf(termsA: Set<string>, termsB: Set<string>): Map<string, number> {
  const idf = new Map<string, number>();
  const union = new Set<string>([...termsA, ...termsB]);
  const docCount = 2;
  for (const term of union) {
    let df = 0;
    if (termsA.has(term)) df++;
    if (termsB.has(term)) df++;
    const value = Math.log((docCount + 1) / (df + 1)) + 1;
    idf.set(term, value);
  }
  return idf;
}

function dot(a: Map<string, number>, b: Map<string, number>): number {
  let result = 0;
  for (const [key, va] of a.entries()) result += va * (b.get(key) || 0);
  return result;
}

function l2Norm(vec: Map<string, number>): number {
  let sum = 0;
  for (const value of vec.values()) sum += value * value;
  return Math.sqrt(sum);
}

function toTfidfVector(tf: Map<string, number>, idf: Map<string, number>): Map<string, number> {
  const vec = new Map<string, number>();
  for (const [term, tfValue] of tf.entries()) vec.set(term, tfValue * (idf.get(term) || 1));
  return vec;
}

/**
 * 计算 JD 与简历文本的余弦相似度
 */
export function calculateCosineSimilarity(jdText: string, resumeText: string): CosineSimilarityResult {
  const jdTerms = extractExpandedTerms(jdText);
  const resumeTerms = extractExpandedTerms(resumeText);

  if (jdTerms.length === 0 || resumeTerms.length === 0) {
    return {
      score: 0,
      cosine: 0,
      overlapTerms: [],
      jdTermCount: jdTerms.length,
      resumeTermCount: resumeTerms.length,
    };
  }

  const jdSet = new Set(jdTerms);
  const resumeSet = new Set(resumeTerms);
  const overlapTerms = [...jdSet].filter((term) => resumeSet.has(term));

  const jdTf = toTfMap(jdTerms);
  const resumeTf = toTfMap(resumeTerms);
  const idf = buildIdf(jdSet, resumeSet);
  const jdVec = toTfidfVector(jdTf, idf);
  const resumeVec = toTfidfVector(resumeTf, idf);

  const denominator = l2Norm(jdVec) * l2Norm(resumeVec);
  const cosine = denominator > 0 ? dot(jdVec, resumeVec) / denominator : 0;
  const score = Math.max(0, Math.min(100, cosine * 100));

  return {
    score,
    cosine,
    overlapTerms: overlapTerms.slice(0, 20),
    jdTermCount: jdTerms.length,
    resumeTermCount: resumeTerms.length,
  };
}
