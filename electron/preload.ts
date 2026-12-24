import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import type { PlcSimuApi, UpdateProgress } from './api';

/** The only things the page may ask the desktop to do. The main process checks every argument again. */
const api: PlcSimuApi = {
  getAppInfo: () => ipcRenderer.invoke('getAppInfo'),
  openProjectsFolder: () => ipcRenderer.invoke('openProjectsFolder'),
  listProjects: () => ipcRenderer.invoke('listProjects'),
  readProjectFile: (name) => ipcRenderer.invoke('readProjectFile', name),
  saveProjectFile: (name, content) => ipcRenderer.invoke('saveProjectFile', name, content),
  pickOpenFile: () => ipcRenderer.invoke('pickOpenFile'),
  pickSaveFile: (content) => ipcRenderer.invoke('pickSaveFile', content),
  checkForUpdates: () => ipcRenderer.invoke('checkForUpdates'),
  downloadUpdate: (assetUrl, filename) => ipcRenderer.invoke('downloadUpdate', assetUrl, filename),
  pullGitUpdate: () => ipcRenderer.invoke('pullGitUpdate'),
  relaunchApp: () => ipcRenderer.invoke('relaunchApp'),
  openExternal: (url) => ipcRenderer.invoke('openExternal', url),
  onUpdateProgress: (callback) => {
    const listener = (_event: IpcRendererEvent, progress: UpdateProgress) => callback(progress);
    ipcRenderer.on('updateProgress', listener);
    return () => ipcRenderer.removeListener('updateProgress', listener);
  },
};

contextBridge.exposeInMainWorld('plcsimu', api);
