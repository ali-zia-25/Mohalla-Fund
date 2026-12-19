export type ApiMode = 'mock' | 'rest';

function resolveApiMode(): ApiMode {
  const mode = (import.meta.env.VITE_API_MODE || '').toLowerCase();
  if (mode === 'rest') return 'rest';
  if (mode === 'mock') return 'mock';
  // Backwards compatibility with legacy Phase 1 env flag
  if (import.meta.env.VITE_USE_MOCK_DATA === 'false') return 'rest';
  return 'mock';
}

export const env = {
  apiMode: resolveApiMode(),
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1',
  enableUtilityCoordination:
    String(import.meta.env.VITE_ENABLE_UTILITY_COORDINATION ?? 'true').toLowerCase() !== 'false',
  appName: 'Mohalla Fund',
  tagline: 'Together, we build better neighbourhoods.',
  neighbourhoodName: 'Model Town',
  isSimulated: resolveApiMode() === 'mock',
} as const;
