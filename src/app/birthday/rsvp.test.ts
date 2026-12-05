import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanMessage, cleanName, validateRsvp, type Rsvp } from './rsvp';

const answer = (): Rsvp => ({ vaiParticipar: true, nome: 'Ana', sobrenome: 'D’Ávila', acompanhantes: [] });

test('attendance requires both names, including when only whitespace is provided', () => {
  assert.equal(validateRsvp(answer()), null);
  for (const nome of ['', '  ', '123', '---']) assert.ok(validateRsvp({ ...answer(), nome }));
  assert.ok(validateRsvp({ ...answer(), sobrenome: '' }));
  assert.ok(validateRsvp({ ...answer(), sobrenome: 'a'.repeat(81) }));
  assert.equal(cleanName('  Ana   Maria  '), 'Ana Maria');
});

test('each companion needs a full name and an adult/child classification', () => {
  const adult = { nome: 'José', sobrenome: 'Silva', tipo: 'adulto' as const };
  const child = { nome: 'Luísa', sobrenome: 'Silva', tipo: 'crianca' as const };
  assert.equal(validateRsvp({ ...answer(), acompanhantes: [adult, child] }), null);
  assert.ok(validateRsvp({ ...answer(), acompanhantes: [{ ...adult, tipo: '' }] }));
  assert.ok(validateRsvp({ ...answer(), acompanhantes: [{ ...child, sobrenome: ' ' }] }));
  assert.ok(validateRsvp({ ...answer(), acompanhantes: Array.from({ length: 21 }, () => adult) }));
});

test('declining permits an anonymous answer and rejects companions', () => {
  const declined = { vaiParticipar: false, nome: '', sobrenome: '', acompanhantes: [] };
  assert.equal(validateRsvp(declined), null);
  assert.ok(validateRsvp({ ...declined, acompanhantes: [{ nome: 'João', sobrenome: 'Silva', tipo: 'adulto' }] }));
});

test('decline messages are optional, preserve line breaks and have a 2000 character limit', () => {
  const declined: Rsvp = { vaiParticipar: false, nome: '', sobrenome: '', acompanhantes: [] };
  for (const mensagem of [undefined, null, '', ' \n\t ', 'Parabéns, Luigi!\nUm abraço.', 'a'.repeat(501), 'a'.repeat(2000)]) {
    assert.equal(validateRsvp({ ...declined, mensagem }), null);
  }
  assert.ok(validateRsvp({ ...declined, mensagem: 'a'.repeat(2001) }));
  assert.equal(cleanMessage('  Parabéns!\nUm  abraço.  '), 'Parabéns!\nUm  abraço.');
  assert.equal(cleanMessage(' \n\t '), null);
  assert.equal(cleanMessage(undefined), null);
});

test('confirmed attendees cannot submit a decline message', () => {
  assert.ok(validateRsvp({ ...answer(), mensagem: 'Não vou conseguir.' }));
  assert.equal(validateRsvp({ ...answer(), mensagem: ' \n ' }), null);
});
