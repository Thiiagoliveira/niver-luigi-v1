export type GuestType = 'adulto' | 'crianca';

export interface Companion {
  nome: string;
  sobrenome: string;
  tipo: GuestType | '';
}

export interface Rsvp {
  vaiParticipar: boolean;
  nome: string;
  sobrenome: string;
  acompanhantes: Companion[];
  mensagem?: string | null;
}

export const MAX_COMPANIONS = 20;
export const MAX_MESSAGE_LENGTH = 2000;

export function cleanMessage(value: string | null | undefined): string | null {
  return value?.trim() || null;
}

export function cleanName(value: string): string {
  return value.trim().replace(/\s+/gu, ' ');
}

export function validName(value: string): boolean {
  const name = cleanName(value);
  return name.length > 0 && name.length <= 80 && /\p{L}/u.test(name);
}

export function validateRsvp(value: Rsvp): string | null {
  if ((value.mensagem?.length ?? 0) > MAX_MESSAGE_LENGTH) return `A mensagem deve ter até ${MAX_MESSAGE_LENGTH} caracteres.`;
  if (value.vaiParticipar && cleanMessage(value.mensagem)) return 'A mensagem está disponível apenas ao escolher “Não vou conseguir”.';
  if (value.vaiParticipar && (!validName(value.nome) || !validName(value.sobrenome))) {
    return 'Preencha seu nome e sobrenome.';
  }
  if (!value.vaiParticipar && ((value.nome && !validName(value.nome)) || (value.sobrenome && !validName(value.sobrenome)))) {
    return 'Confira o nome e o sobrenome informados.';
  }
  if (value.acompanhantes.length > MAX_COMPANIONS) return `Adicione até ${MAX_COMPANIONS} acompanhantes.`;
  if (!value.vaiParticipar && value.acompanhantes.length) return 'Acompanhantes só podem ser incluídos ao confirmar presença.';
  if (value.acompanhantes.some(guest => !validName(guest.nome) || !validName(guest.sobrenome) || !['adulto', 'crianca'].includes(guest.tipo))) {
    return 'Preencha o nome, o sobrenome e o tipo de cada acompanhante.';
  }
  return null;
}
