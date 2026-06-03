'use client';

import { useEffect, useRef, useState } from 'react';
import type { RoomSnapshot } from '@/lib/shared/types';

export interface RoomStreamState {
  snapshot: RoomSnapshot | null;
  connected: boolean;
  error: string | null;
}

export function useRoomStream(code: string | null): RoomStreamState {
  const [state, setState] = useState<RoomStreamState>({
    snapshot: null,
    connected: false,
    error: null,
  });
  const lastVersionRef = useRef<number>(-1);
  const backoffRef = useRef<number>(1000);
  const sourceRef = useRef<EventSource | null>(null);
  const cancelledRef = useRef<boolean>(false);

  useEffect(() => {
    cancelledRef.current = false;
    if (!code) {
      lastVersionRef.current = -1;
      return;
    }
    lastVersionRef.current = -1;

    const connect = () => {
      if (cancelledRef.current) return;
      const es = new EventSource(`/api/rooms/${encodeURIComponent(code)}/state`, {
        withCredentials: true,
      });
      sourceRef.current = es;
      es.addEventListener('open', () => {
        backoffRef.current = 1000;
        setState((s) => ({ ...s, connected: true, error: null }));
      });
      es.addEventListener('state', (ev) => {
        try {
          const payload = JSON.parse((ev as MessageEvent).data) as RoomSnapshot;
          if (payload.room.version < lastVersionRef.current) return;
          lastVersionRef.current = payload.room.version;
          setState({ snapshot: payload, connected: true, error: null });
        } catch {
          setState((s) => ({ ...s, error: 'parse_error' }));
        }
      });
      es.addEventListener('error', () => {
        es.close();
        sourceRef.current = null;
        setState((s) => ({ ...s, connected: false }));
        if (!cancelledRef.current) {
          const delay = backoffRef.current;
          backoffRef.current = Math.min(backoffRef.current * 2, 10000);
          setTimeout(connect, delay);
        }
      });
    };

    connect();
    return () => {
      cancelledRef.current = true;
      sourceRef.current?.close();
      sourceRef.current = null;
    };
  }, [code]);

  return state;
}
