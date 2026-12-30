'use strict';

const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('bibleBroadcastDesktop', {
  isDesktop: true,
  platform: process.platform
});
