import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filterPeople, type ConfirmedPerson } from './organization';

const people: ConfirmedPerson[] = [
  { id: 'a:0', nome: 'José', sobrenome: 'Ávila', tipo: 'adulto', responsavel: 'José Ávila', principal: true },
  { id: 'a:1', nome: 'Luísa', sobrenome: 'Silva', tipo: 'crianca', responsavel: 'José Ávila', principal: false },
  { id: 'b:0', nome: 'Ana', sobrenome: 'Maria', tipo: 'adulto', responsavel: 'Ana Maria', principal: true },
];

test('search finds full names and invitation owners without requiring accents or matching case', () => {
  assert.deepEqual(filterPeople(people, 'JOSE avila', 'todos').map(person => person.id), ['a:0', 'a:1']);
  assert.deepEqual(filterPeople(people, 'luisa silva', 'todos').map(person => person.id), ['a:1']);
  assert.deepEqual(filterPeople(people, '  maria ana  ', 'todos').map(person => person.id), ['b:0']);
});

test('adult/child filters combine with search without mutating the guest list', () => {
  assert.deepEqual(filterPeople(people, 'jose', 'crianca').map(person => person.id), ['a:1']);
  assert.equal(filterPeople(people, '', 'adulto').length, 2);
  assert.equal(filterPeople(people, 'inexistente', 'todos').length, 0);
  assert.equal(filterPeople([], '', 'todos').length, 0);
  assert.equal(people.length, 3);
});
