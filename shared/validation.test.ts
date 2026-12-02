import { describe, expect, it } from 'vitest';
import {
  name,
  address,
  password,
  email,
  rating,
  registration,
  createStore,
  userList,
  storeList,
} from './validation';
describe('assignment validation boundaries', () => {
  it.each([
    [19, false],
    [20, true],
    [60, true],
    [61, false],
  ])(
    'counts Unicode name characters consistently with PostgreSQL: %i',
    (n, valid) => expect(name.safeParse('😀'.repeat(n)).success).toBe(valid),
  );
  it.each([
    [400, true],
    [401, false],
  ])('counts Unicode address characters: %i', (n, valid) =>
    expect(address.safeParse('😀'.repeat(n)).success).toBe(valid),
  );
  it.each([
    [19, false],
    [20, true],
    [60, true],
    [61, false],
  ])('name length %i → %s', (n, valid) =>
    expect(name.safeParse('a'.repeat(n)).success).toBe(valid),
  );
  it.each([
    [400, true],
    [401, false],
  ])('address length %i → %s', (n, valid) =>
    expect(address.safeParse('a'.repeat(n)).success).toBe(valid),
  );
  it.each([
    [7, false],
    [8, true],
    [16, true],
    [17, false],
  ])('password length %i → %s', (n, valid) =>
    expect(password.safeParse('A!' + 'a'.repeat(n - 2)).success).toBe(valid),
  );
  it.each(['abcdefgh!', 'Abcdefgh', '        ', '', 'AAAAAAAA'])(
    'rejects invalid password %s',
    (v) => expect(password.safeParse(v).success).toBe(false),
  );
  it('does not require numbers or lowercase', () =>
    expect(password.safeParse('AAAAAAA!').success).toBe(true));
  it.each(['invalid', 'a@', 'a@b', '@test.com', '   ', ''])(
    'rejects invalid email %s',
    (v) => expect(email.safeParse(v).success).toBe(false),
  );
  it('normalizes emails', () =>
    expect(email.parse(' USER@Example.com ')).toBe('user@example.com'));
  it.each([0, 6, 1.5, '3', null, undefined, true, {}, []])(
    'rejects invalid rating %j',
    (v) => expect(rating.safeParse({ rating: v }).success).toBe(false),
  );
  it.each([1, 5])('accepts rating %i', (v) =>
    expect(rating.safeParse({ rating: v }).success).toBe(true),
  );
  it.each(['', '   '])('rejects blank required fields %j', (v) => {
    expect(name.safeParse(v).success).toBe(false);
    expect(address.safeParse(v).success).toBe(false);
  });
  it('rejects public role escalation', () =>
    expect(
      registration.safeParse({
        name: 'A'.repeat(20),
        email: 'a@example.com',
        address: 'Pune',
        password: 'Password!',
        role: 'ADMIN',
      }).success,
    ).toBe(false));
  it('rejects malformed queries', () => {
    expect(userList.safeParse({ page: 0 }).success).toBe(false);
    expect(storeList.safeParse({ sort: 'DROP TABLE' }).success).toBe(false);
  });
  it('rejects two owner assignment modes', () =>
    expect(
      createStore.safeParse({
        name: 'A'.repeat(20),
        email: 'a@example.com',
        address: 'Pune',
        ownerId: 'e686d885-1f1d-4e76-8b3e-1d154df2ec4d',
        owner: {
          name: 'A'.repeat(20),
          email: 'b@example.com',
          address: 'Pune',
          password: 'Password!',
        },
      }).success,
    ).toBe(false));
});
