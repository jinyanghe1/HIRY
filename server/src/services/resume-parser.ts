/**
 * 简历文件解析器
 * 支持 PDF 和 DOCX 格式
 */

import fs from 'fs';
import mammoth from 'mammoth';
import pdfParse from 'pdf-parse';
import logger from '../logger';

export interface ParsedResume {
  rawContent: string;
  name?: string;
  phone?: string;
  email?: string;
}

/**
 * 解析简历文件
 */
export async function parseResume(filePath: string, ext: string): Promise<ParsedResume> {
  let rawContent = '';

  try {
    if (ext === '.pdf') {
      rawContent = await parsePDF(filePath);
    } else if (ext === '.docx' || ext === '.doc') {
      rawContent = await parseDOCX(filePath);
    } else {
      rawContent = fs.readFileSync(filePath, 'utf-8');
    }
  } catch (error: any) {
    logger.error(`解析文件失败: ${filePath}`, { error: error.message });
    throw error;
  }

  // 基础信息提取（正则匹配）
  const name = extractName(rawContent);
  const phone = extractPhone(rawContent);
  const email = extractEmail(rawContent);

  return { rawContent, name, phone, email };
}

async function parsePDF(filePath: string): Promise<string> {
  const buffer = fs.readFileSync(filePath);
  const data = await pdfParse(buffer);
  return data.text;
}

async function parseDOCX(filePath: string): Promise<string> {
  const result = await mammoth.extractRawText({ path: filePath });
  return result.value;
}

/**
 * 从简历文本中提取姓名（启发式匹配）
 */
function extractName(text: string): string | undefined {
  // 中文姓名：2-4个汉字
  const chineseNameMatch = text.match(/^[\u4e00-\u9fa5]{2,4}/m);
  if (chineseNameMatch) return chineseNameMatch[0];

  // 英文姓名
  const englishNameMatch = text.match(/^[A-Z][a-z]+ [A-Z][a-z]+/m);
  if (englishNameMatch) return englishNameMatch[0];

  return undefined;
}

/**
 * 从简历文本中提取手机号
 */
function extractPhone(text: string): string | undefined {
  // 中国手机号
  const cnPhone = text.match(/1[3-9]\d{9}/);
  if (cnPhone) return cnPhone[0];

  // 国际电话号码
  const intlPhone = text.match(/\+?\d{1,4}[\s-]?\(?\d{1,4}\)?[\s-]?\d{3,4}[\s-]?\d{3,4}/);
  if (intlPhone) return intlPhone[0];

  return undefined;
}

/**
 * 从简历文本中提取邮箱
 */
function extractEmail(text: string): string | undefined {
  const emailMatch = text.match(/[\w.+-]+@[\w-]+\.[\w.]+/);
  return emailMatch ? emailMatch[0] : undefined;
}
