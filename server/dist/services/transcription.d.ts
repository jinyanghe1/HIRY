/**
 * 语音转写服务 - OpenAI Whisper
 * 纪要生成技术方案：Whisper (语音→文字) + DeepSeek (文字→纪要)
 */
/**
 * 上传并转写音频文件
 */
export declare function transcribeAudio(interviewId: string, audioPath: string): Promise<string>;
/**
 * 获取转写结果并生成面试纪要
 */
export declare function getTranscriptionWithSummary(transcriptionId: string): Promise<any>;
//# sourceMappingURL=transcription.d.ts.map