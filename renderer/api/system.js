// Gerät, Updates, Fenster und Menü.

import { bridge } from './bridge.js'

export const systemApi = bridge([
  'getDeviceSettings',
  'updateDeviceSettings',
  'getUpdateState',
  'checkForUpdates',
  'installUpdate',
  'onUpdateState',
  'isWindowVisible',
  'onWindowShown',
  'onMenuAction',
])
