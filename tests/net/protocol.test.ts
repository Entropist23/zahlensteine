import { describe, expect, test } from 'vitest';
import { PROTOCOL_VERSION, parseClientMessage, parseHostMessage, type PlayerView } from '../../src/net/protocol';

const view: PlayerView = {
  you: 'a', hostId: 'a', phase: 'playing',
  players: [{ id: 'a', name: 'Anna', tileCount: 1, hasMelded: true, connected: true, active: true, total: 0 }],
  currentId: 'a', turnNumber: 1, table: [[1, 2, 3]], draft: null, rack: [4], poolCount: 9, msLeft: null, paused: false, result: null,
};

describe('Nachrichten an den Gastgeber', () => {
  test.each([
    ['null', null], ['Text', 'x'], ['leer', {}], ['unbekannt', { type: 'boom' }],
    ['Stein 106', { type: 'play', turn: 1, table: [[106]] }],
    ['negativer Stein', { type: 'play', turn: 1, table: [[-1]] }],
    ['Kommazahl', { type: 'draft', turn: 1, table: [[1.5]] }],
    ['Tisch fehlt', { type: 'play', turn: 1 }],
    ['leere Kombination', { type: 'play', turn: 1, table: [[]] }],
    ['zu viele Steine', { type: 'play', turn: 1, table: [Array.from({ length: 107 }, () => 1)] }],
    ['Zugnummer fehlt', { type: 'draw' }],
    ['Name zu lang', { type: 'hello', v: PROTOCOL_VERSION, name: 'x'.repeat(201), seat: null }],
    ['Name keine Zeichenkette', { type: 'hello', v: PROTOCOL_VERSION, name: 7, seat: null }],
  ])('abgelehnt: %s', (_n, raw) => expect(parseClientMessage(raw)).toBeNull());
  test('Zusatzfelder fallen weg', () => {
    expect(parseClientMessage({ type: 'draw', turn: 3, x: 1 })).toEqual({ type: 'draw', turn: 3 });
    expect(parseClientMessage({ type: 'play', turn: 3, table: [[1, 2, 3]], x: 1 })).toEqual({ type: 'play', turn: 3, table: [[1, 2, 3]] });
    expect(parseClientMessage({ type: 'ping', x: 1 })).toEqual({ type: 'ping' });
  });
  test('Gast meldet, ob er gemischte Reihen kennt', () => {
    const hello = { type: 'hello', v: PROTOCOL_VERSION, name: 'Ben', seat: null };
    expect(parseClientMessage(hello)).toEqual({ ...hello, mixed: false });
    expect(parseClientMessage({ ...hello, mixed: true })).toEqual({ ...hello, mixed: true });
  });
  test('fremde Version bleibt lesbar', () => {
    expect(parseClientMessage({ type: 'hello', v: 99, neu: true })).toEqual({ type: 'hello', v: 99, name: '', seat: null });
  });
});

describe('Nachrichten an Spieler', () => {
  test.each([
    ['null', null], ['unbekannt', { type: 'boom' }], ['Grund unbekannt', { type: 'closed', reason: 'x' }],
    ['Ansicht leer', { type: 'view', view: {} }], ['Brett kaputt', { type: 'view', view: { ...view, rack: ['a'] } }],
    ['Spieler kaputt', { type: 'view', view: { ...view, players: [{}] } }],
  ])('abgelehnt: %s', (_n, raw) => expect(parseHostMessage(raw)).toBeNull());
  test('Zusatzregel: Wahrheitswert oder, bei älteren Gastgebern, nicht vorhanden', () => {
    expect(parseHostMessage({ type: 'view', view: { ...view, mixedRuns: true } })).not.toBeNull();
    expect(parseHostMessage({ type: 'view', view: { ...view, mixedRuns: 'ja' } })).toBeNull();
  });
  test('gültig', () => {
    expect(parseHostMessage({ type: 'view', view })).toEqual({ type: 'view', view });
    expect(parseHostMessage({ type: 'closed', reason: 'replaced' })).toEqual({ type: 'closed', reason: 'replaced' });
    expect(parseHostMessage({ type: 'welcome', seat: 's' })).toEqual({ type: 'welcome', seat: 's' });
    expect(parseHostMessage({ type: 'reject', reason: 'invalid-set' })).toEqual({ type: 'reject', reason: 'invalid-set' });
  });
});
