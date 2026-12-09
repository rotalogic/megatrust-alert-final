import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../utils/api';
import type { EmergencyContact } from '../types';
import { DEFAULT_CRITERIA } from '../../shared/quake';
import { t } from '../i18n';

export interface AccountSettings {
  contacts: EmergencyContact[];
  telegramBotToken: string;
  durationSeconds: number;
  radiusKm: number;
  minMagnitude: number;
}

const EMPTY: AccountSettings = { contacts: [], telegramBotToken: '', durationSeconds: 14400, ...DEFAULT_CRITERIA };

export function useAccountSettings() {
  const [settings, setSettings] = useState<AccountSettings>(EMPTY);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const loaded = useRef(false);

  const load = useCallback(async () => {
    setState('loading');
    try {
      const data = await api<{ settings: AccountSettings }>('/settings');
      setSettings(data.settings);
      loaded.current = true;
      setState('ready');
    } catch {
      setState('error');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /** Rejects with the server's reason, leaving the previous values in place. */
  const save = useCallback(async (patch: Partial<AccountSettings>) => {
    // Saving before the first load would overwrite stored contacts with an empty list.
    if (!loaded.current) throw new Error(t('Pengaturan akun belum termuat. Coba muat ulang.'));
    const data = await api<{ settings: AccountSettings }>('/settings', 'PUT', patch);
    setSettings(data.settings);
  }, []);

  return { settings, state, reload: load, save };
}
