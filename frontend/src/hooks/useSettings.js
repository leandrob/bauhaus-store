import { useState, useEffect } from 'react';
import { api } from '@/lib/api';

let cached = null;

// Loads public store settings once and caches them in memory.
export function useSettings() {
  const [settings, setSettings] = useState(cached || {});

  useEffect(() => {
    if (cached) return;
    api.get('/settings').then((data) => {
      cached = data;
      setSettings(data);
    }).catch(() => {});
  }, []);

  return settings;
}
