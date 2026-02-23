/**
 * 简历文件解析器
 * 支持 PDF 和 DOCX 格式
 */
export interface ParsedResume {
    rawContent: string;
    name?: string;
    phone?: string;
    email?: string;
}
/**
 * 解析简历文件
 */
export declare function parseResume(filePath: string, ext: string): Promise<ParsedResume>;
//# sourceMappingURL=resume-parser.d.ts.map