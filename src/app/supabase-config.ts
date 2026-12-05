export interface SupabaseConfig {
  url: string;
  publishableKey: string;
}

export async function loadSupabaseConfig(): Promise<SupabaseConfig> {
  const response = await fetch('/assets/config/supabase.json', { cache: 'no-store', signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error('Configuração indisponível.');
  const config: SupabaseConfig = await response.json();
  if (!config.url || !config.publishableKey) throw new Error('Configuração indisponível.');
  const url = new URL(config.url);
  if (url.protocol !== 'https:' || !/^[a-z0-9-]+\.supabase\.co$/.test(url.hostname)) throw new Error('Configuração inválida.');
  const key = config.publishableKey;
  if (!key.startsWith('sb_publishable_') && !isAnonKey(key)) throw new Error('Chave pública inválida.');
  return { url: url.origin, publishableKey: key };
}

function isAnonKey(key: string): boolean {
  try {
    const payload = key.split('.')[1];
    return JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))).role === 'anon';
  } catch {
    return false;
  }
}
