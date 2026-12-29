export interface Connection {
  send(msg: unknown): void;
  close(): void;
  onMessage(cb: (raw: unknown) => void): void;
  onClose(cb: () => void): void;
}

export interface HostTransport {
  open(roomId: string): Promise<void>;
  onConnection(cb: (c: Connection) => void): void;
  close(): void;
}

export interface GuestTransport {
  connect(roomId: string): Promise<Connection>;
}

export type ConnectProblem = 'host-unavailable' | 'broker-down' | 'blocked';

export class ConnectError extends Error {
  constructor(readonly problem: ConnectProblem) {
    super(problem);
  }
}
