import { Injectable } from '@angular/core';
import { loadSupabaseConfig } from '../supabase-config';
import { OrganizationData } from './organization';

@Injectable({ providedIn: 'root' })
export class OrganizationService {
  async load(signal: AbortSignal): Promise<OrganizationData> {
    try {
      const config = await loadSupabaseConfig();
      const response = await fetch(`${config.url}/rest/v1/rpc/listar_confirmados_organizacao`, {
        method: 'POST', cache: 'no-store', signal,
        headers: { apikey: config.publishableKey, 'Content-Type': 'application/json' },
        body: '{}',
      });
      if (!response.ok) throw new Error('load');
      return await response.json();
    } catch (error) {
      if (signal.aborted) throw error;
      throw new Error('Não foi possível carregar os convidados. Confira sua conexão e tente novamente.');
    }
  }
}
