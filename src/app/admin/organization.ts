export interface ConfirmedPerson {
  id: string;
  nome: string;
  sobrenome: string;
  tipo: 'adulto' | 'crianca';
  responsavel: string;
  principal: boolean;
}

export interface OrganizationData {
  resumo: { total: number; adultos: number; criancas: number; confirmacoes: number };
  pessoas: ConfirmedPerson[];
}

export type PersonFilter = 'todos' | 'adulto' | 'crianca';

export function filterPeople(people: ConfirmedPerson[], query: string, type: PersonFilter): ConfirmedPerson[] {
  const normalized = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR');
  const terms = normalized(query).trim().split(/\s+/u).filter(Boolean);
  return people.filter(person => {
    if (type !== 'todos' && person.tipo !== type) return false;
    const text = normalized(`${person.nome} ${person.sobrenome} ${person.responsavel}`);
    return terms.every(term => text.includes(term));
  });
}
