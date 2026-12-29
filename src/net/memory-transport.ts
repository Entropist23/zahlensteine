import { ConnectError, type Connection, type GuestTransport, type HostTransport } from './transport';

class MemoryEnd implements Connection {
  peer!: MemoryEnd;
  open = true;
  private messageCbs: ((raw: unknown) => void)[] = [];
  private closeCbs: (() => void)[] = [];

  send(msg: unknown): void {
    if (!this.open) return;
    const copy: unknown = structuredClone(msg);
    const { peer } = this;
    queueMicrotask(() => peer.open && peer.messageCbs.forEach((cb) => cb(copy)));
  }
  onMessage(cb: (raw: unknown) => void): void {
    this.messageCbs.push(cb);
  }
  onClose(cb: () => void): void {
    this.closeCbs.push(cb);
  }
  close(): void {
    // Bereits gesendete Nachrichten kommen noch an.
    queueMicrotask(() => {
      for (const end of [this, this.peer]) {
        if (!end.open) continue;
        end.open = false;
        end.closeCbs.forEach((cb) => cb());
      }
    });
  }
}

/** Zwei verbundene Enden im selben Fenster. */
export function memoryPair(): [Connection, Connection] {
  const a = new MemoryEnd();
  const b = new MemoryEnd();
  a.peer = b;
  b.peer = a;
  return [a, b];
}

/** Netz im Speicher, für Tests. */
export class MemoryNetwork {
  private rooms = new Map<string, (c: Connection) => void>();
  private ends: Connection[] = [];

  host(): HostTransport {
    let accept: (c: Connection) => void = () => {};
    let room: string | null = null;
    const enter = (c: Connection) => accept(c);
    return {
      open: async (roomId) => {
        room = roomId;
        this.rooms.set(roomId, enter);
      },
      onConnection: (cb) => {
        accept = cb;
      },
      close: () => {
        // Ein neuerer Gastgeber im selben Raum bleibt erreichbar.
        if (room && this.rooms.get(room) === enter) this.rooms.delete(room);
      },
    };
  }

  guest(): GuestTransport {
    return {
      connect: async (roomId) => {
        const accept = this.rooms.get(roomId);
        if (!accept) throw new ConnectError('host-unavailable');
        const [mine, theirs] = memoryPair();
        this.ends.push(mine);
        accept(theirs);
        return mine;
      },
    };
  }

  dropAll(): void {
    this.ends.splice(0).forEach((end) => end.close());
  }
}
