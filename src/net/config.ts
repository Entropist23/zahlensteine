import type { PeerOptions } from 'peerjs';

/**
 * Einzige Stelle für die Adresse des Vermittlungsdienstes.
 * Ohne Angaben nutzt PeerJS seinen kostenlosen öffentlichen Dienst.
 */
export function peerOptions(): PeerOptions {
  const { VITE_PEER_HOST: host, VITE_PEER_PORT: port } = import.meta.env as Record<string, string | undefined>;
  if (!host) return {};
  const local = host === 'localhost';
  return { host, port: Number(port ?? 443), path: '/', secure: !local, ...(local ? { config: { iceServers: [] } } : {}) };
}
