import { Peer, type DataConnection } from 'peerjs';
import { peerOptions } from './config';
import { ConnectError, type Connection, type ConnectProblem, type GuestTransport, type HostTransport } from './transport';

const OPEN_TIMEOUT_MS = 15_000;
const ID_RETRY_MS = 2_000;
const ID_RETRY_FOR_MS = 30_000;
const FLUSH_MS = 500;

const BROKER_ERRORS = ['network', 'server-error', 'socket-error', 'socket-closed', 'disconnected'];

function wrap(data: DataConnection, onGone: () => void = () => {}): Connection {
  const closeCbs: (() => void)[] = [];
  let closed = false;
  const gone = () => {
    if (closed) return;
    closed = true;
    onGone();
    closeCbs.forEach((cb) => cb());
  };
  data.on('close', gone);
  data.on('error', gone);
  return {
    send: (msg) => {
      if (data.open) void data.send(msg);
    },
    close: () => {
      // Erst die letzten Nachrichten ausliefern, dann trennen.
      setTimeout(() => {
        data.close();
        gone();
      }, FLUSH_MS);
    },
    onMessage: (cb) => void data.on('data', cb),
    onClose: (cb) => void closeCbs.push(cb),
  };
}

export class PeerHostTransport implements HostTransport {
  private peer: Peer | null = null;
  private accept: (c: Connection) => void = () => {};
  private closed = false;

  onConnection(cb: (c: Connection) => void): void {
    this.accept = cb;
  }

  /** Nach einem Neuladen kann die Raumkennung noch kurz belegt sein, deshalb mehrere Versuche. */
  async open(roomId: string): Promise<void> {
    const until = Date.now() + ID_RETRY_FOR_MS;
    for (;;) {
      if (this.closed) return;
      const error = await this.tryOpen(roomId);
      if (!error) return;
      if (error !== 'unavailable-id' || Date.now() >= until) throw new ConnectError('broker-down');
      await new Promise((resolve) => setTimeout(resolve, ID_RETRY_MS));
    }
  }

  close(): void {
    this.closed = true;
    const { peer } = this;
    setTimeout(() => peer?.destroy(), 2 * FLUSH_MS);
  }

  private tryOpen(roomId: string): Promise<string | null> {
    return new Promise((resolve) => {
      const peer = new Peer(roomId, peerOptions());
      this.peer = peer;
      const fail = (type: string) => {
        clearTimeout(timer);
        if (!peer.destroyed) peer.destroy();
        resolve(type);
      };
      const timer = setTimeout(() => fail('network'), OPEN_TIMEOUT_MS);
      let opened = false;
      peer.on('open', () => {
        opened = true;
        clearTimeout(timer);
        resolve(null);
      });
      peer.on('error', (error) => {
        if (!opened) fail(error.type);
      });
      // Fällt nur der Vermittler weg, laufen bestehende Spielverbindungen weiter.
      peer.on('disconnected', () => {
        if (opened) this.reconnectLater(peer);
      });
      peer.on('connection', (data) => {
        // Browser melden „offen“ mitunter doppelt. Der Gast bekäme sonst zwei Plätze.
        data.once('open', () => this.accept(wrap(data)));
      });
    });
  }

  private reconnectLater(peer: Peer): void {
    setTimeout(() => {
      if (this.closed || peer.destroyed || !peer.disconnected) return;
      peer.reconnect();
      setTimeout(() => this.reconnectLater(peer), OPEN_TIMEOUT_MS);
    }, ID_RETRY_MS);
  }
}

export class PeerGuestTransport implements GuestTransport {
  connect(roomId: string): Promise<Connection> {
    return new Promise((resolve, reject) => {
      const peer = new Peer(peerOptions());
      let settled = false;
      const fail = (problem: ConnectProblem) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        peer.destroy();
        reject(new ConnectError(problem));
      };
      let timer = setTimeout(() => fail('broker-down'), OPEN_TIMEOUT_MS);
      peer.on('error', (error) => {
        if (error.type === 'peer-unavailable') fail('host-unavailable');
        else fail(BROKER_ERRORS.includes(error.type) ? 'broker-down' : 'blocked');
      });
      peer.on('open', () => {
        clearTimeout(timer);
        timer = setTimeout(() => fail('blocked'), OPEN_TIMEOUT_MS);
        const data = peer.connect(roomId, { serialization: 'json', reliable: true });
        data.on('error', () => fail('blocked'));
        data.on('open', () => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(wrap(data, () => peer.destroy()));
        });
      });
    });
  }
}
