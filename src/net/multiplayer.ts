import type { ChessVariant, PieceColor } from '../types/chess';

export interface OnlineRoomState {
  code: string;
  fen: string;
  pgn: string;
  turn: PieceColor;
  variant: ChessVariant;
  timeControlLabel: string;
  white: { username: string; rating: number; clientId: string; avatarUrl?: string; avatarFrame?: string } | null;
  black: { username: string; rating: number; clientId: string; avatarUrl?: string; avatarFrame?: string } | null;
  whiteMs: number;
  blackMs: number;
  checksDelivered: { w: number; b: number };
  result: '1-0' | '0-1' | '1/2-1/2' | null;
  reason: string;
  drawOfferedBy: PieceColor | null;
  chat: Array<{ id: string; author: string; text: string; createdAt: number }>;
  moves: Array<{ san: string; from: string; to: string; color: PieceColor; fenAfter: string; clockMs: number }>;
}

type ServerMessage =
  | { type: 'welcome'; clientId: string }
  | { type: 'presence'; onlineCount: number; liveGamesCount: number }
  | { type: 'match:queued'; position: number }
  | { type: 'match:cancelled' }
  | { type: 'match:found'; room: OnlineRoomState }
  | { type: 'room:state'; room: OnlineRoomState; lastMove?: { from: string; to: string; san: string } }
  | {
      type: 'game:emoji';
      emoji: string;
      senderClientId: string;
      senderColor: PieceColor;
      senderName: string;
      timestamp: number;
    }
  | { type: 'error'; message: string };

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<(msg: ServerMessage) => void>();
  private clientId = '';
  private reconnectTimer: number | null = null;
  private closedManually = false;

  constructor() {
    try {
      const saved = localStorage.getItem('chronicle_client_id');
      if (saved) this.clientId = saved;
    } catch {
      // ignore storage errors
    }
  }

  getClientId() {
    return this.clientId;
  }

  connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.closedManually = false;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data) as ServerMessage;
        if (msg.type === 'welcome') {
          if (!this.clientId) {
            this.clientId = msg.clientId;
            try {
              localStorage.setItem('chronicle_client_id', this.clientId);
            } catch {
              // ignore
            }
          }
        }
        this.listeners.forEach((cb) => cb(msg));
      } catch {
        // ignore invalid frames
      }
    };

    ws.onclose = () => {
      if (!this.closedManually && !this.reconnectTimer) {
        this.reconnectTimer = window.setTimeout(() => {
          this.reconnectTimer = null;
          this.connect();
        }, 2500);
      }
    };
  }

  disconnect() {
    this.closedManually = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }

  subscribe(cb: (msg: ServerMessage) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  send(payload: Record<string, unknown>) {
    this.connect();
    const withId = { ...payload, clientId: this.clientId || undefined };
    const serialized = JSON.stringify(withId);
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(serialized);
    } else if (this.ws) {
      const ws = this.ws;
      const onOpen = () => {
        ws.removeEventListener('open', onOpen);
        if (ws.readyState === WebSocket.OPEN) ws.send(serialized);
      };
      ws.addEventListener('open', onOpen);
    }
  }
}

export const multiplayerClient = new MultiplayerClient();
