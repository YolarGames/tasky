import { api } from './desktop-bridge.js';

function systemUses24HourTime() {
  const { hourCycle } = new Intl.DateTimeFormat(api.systemLocale, { hour: 'numeric' }).resolvedOptions();
  return hourCycle === 'h23' || hourCycle === 'h24';
}

const firstInstallSettings = () => ({ showDailyProgress: true, use24HourTime: systemUses24HourTime(), showDone: false, showNotifications: true, sortBy: { status: true, priority: true, dateTime: true } });

export const settings = api ? { ...firstInstallSettings(), ...api.loadSettings() } : {};
export const saveSettings = () => api.saveSettings(settings);
