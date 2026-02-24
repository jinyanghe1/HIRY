import { contextBridge } from 'electron';

contextBridge.exposeInMainWorld('hiryDesktop', {
  platform: process.platform,
  electronVersion: process.versions.electron,
  nodeVersion: process.versions.node,
});
