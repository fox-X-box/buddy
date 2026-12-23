import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('buddyGoogle', (origin: string, challenge: string) =>
  ipcRenderer.invoke('buddy:google', origin, challenge));
