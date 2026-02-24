/**
 * 语音转写服务 - OpenAI Whisper
 * 纪要生成技术方案：Whisper (语音→文字) + DeepSeek (文字→纪要)
 */
/**
 * 上传并转写音频文件 (异步处理)
 */
export declare function transcribeAudio(interviewId: string, audioPath: string): Promise<string>;
/**
 * 获取转写结果（纪要由后台异步生成）
 */
export declare function getTranscriptionWithSummary(transcriptionId: string): Promise<any>;
//# sourceMappingURL=transcription.d.ts.map