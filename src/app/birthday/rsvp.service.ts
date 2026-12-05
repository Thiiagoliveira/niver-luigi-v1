import { Injectable } from '@angular/core';
import { cleanMessage, cleanName, type Rsvp, validateRsvp } from './rsvp';
import { loadSupabaseConfig } from '../supabase-config';

@Injectable({ providedIn: 'root' })
export class RsvpService {
  async submit(value: Rsvp, requestId: string): Promise<void> {
    const validation = validateRsvp(value);
    if (validation) throw new Error(validation);

    try {
      const config = await loadSupabaseConfig();
      const key = config.publishableKey;
      const response = await fetch(`${config.url}/rest/v1/rpc/confirmar_presenca`, {
        method: 'POST',
        headers: { apikey: key, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          p_request_id: requestId,
          p_vai_participar: value.vaiParticipar,
          p_nome: cleanName(value.nome),
          p_sobrenome: cleanName(value.sobrenome),
          p_mensagem: cleanMessage(value.mensagem),
          p_acompanhantes: value.acompanhantes.map(guest => ({
            nome: cleanName(guest.nome), sobrenome: cleanName(guest.sobrenome), tipo: guest.tipo,
          })),
        }),
      });
      if (!response.ok) throw new Error('submit');
    } catch (error) {
      throw new Error('Não foi possível enviar sua resposta. Confira sua conexão e tente novamente.');
    }
  }

}
