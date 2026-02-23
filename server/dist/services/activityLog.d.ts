export type EntityType = 'resume' | 'interview' | 'transcription' | 'config' | 'system';
export interface LogEntry {
    action: string;
    entity_type: EntityType;
    entity_id?: string;
    entity_name?: string;
    details?: string;
}
export declare function logActivity(entry: LogEntry): void;
//# sourceMappingURL=activityLog.d.ts.map