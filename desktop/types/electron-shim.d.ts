declare module 'electron' {
  export const app: any;
  export const contextBridge: any;
  export const dialog: any;
  export const shell: any;

  export interface BrowserWindowConstructorOptions {
    [key: string]: any;
  }

  export class BrowserWindow {
    constructor(options?: BrowserWindowConstructorOptions);
    webContents: any;
    show(): void;
    once(event: string, listener: (...args: any[]) => void): this;
    loadURL(url: string): Promise<void>;
    isDestroyed(): boolean;
    static getAllWindows(): BrowserWindow[];
  }
}

declare module 'electron-updater' {
  export const autoUpdater: any;
}
