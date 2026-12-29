import { expect, test } from 'vitest';
import { MemoryNetwork } from '../../src/net/memory-transport';
import type { Connection } from '../../src/net/transport';

const tick = () => new Promise((r) => setTimeout(r, 0));

async function pair() {
  const net = new MemoryNetwork();
  const host = net.host();
  const incoming: Connection[] = [];
  host.onConnection((c) => incoming.push(c));
  await host.open('raum');
  const guest = await net.guest().connect('raum');
  return { net, host, guest, server: incoming[0]! };
}

test('liefert Kopien und nicht sofort', async () => {
  const { guest, server } = await pair();
  const got: unknown[] = [];
  server.onMessage((m) => got.push(m));
  const msg = { a: [1] };
  guest.send(msg);
  expect(got).toEqual([]);
  msg.a.push(2);
  await tick();
  expect(got).toEqual([{ a: [1] }]);
});
test('dropAll trennt beide Seiten', async () => {
  const { net, guest, server } = await pair();
  let closed = 0;
  guest.onClose(() => closed++);
  server.onClose(() => closed++);
  net.dropAll();
  await tick();
  expect(closed).toBe(2);
});
test('ohne Gastgeber', async () => {
  await expect(new MemoryNetwork().guest().connect('raum')).rejects.toMatchObject({ problem: 'host-unavailable' });
});
test('geschlossener Gastgeber ist nicht erreichbar', async () => {
  const { net, host } = await pair();
  host.close();
  await expect(net.guest().connect('raum')).rejects.toMatchObject({ problem: 'host-unavailable' });
});
