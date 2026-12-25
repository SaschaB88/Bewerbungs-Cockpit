// Gerät, Updates, Fenster, Menü und Zwischenablage.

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
  'copyText',
])
