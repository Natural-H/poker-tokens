import { SSE_HEARTBEAT_MS } from '@/lib/shared/poker';
import { snapshot } from './rooms';

type Subscriber = {
  controller: ReadableStreamDefaultController<Uint8Array>;
  playerId: string | null;
};

declare global {
  var __pokerBroadcasters: Map<string, Set<Subscriber>> | undefined;
  var __pokerHearts: Map<string, NodeJS.Timeout> | undefined;
}

const broadcasters: Map<string, Set<Subscriber>> =
  globalThis.__pokerBroadcasters ?? new Map();
if (!globalThis.__pokerBroadcasters) globalThis.__pokerBroadcasters = broadcasters;

const hearts: Map<string, NodeJS.Timeout> = globalThis.__pokerHearts ?? new Map();
if (!globalThis.__pokerHearts) globalThis.__pokerHearts = hearts;

const encoder = new TextEncoder();
const HEARTBEAT = encoder.encode(': ping\n\n');

function ensureHeartbeat(code: string): void {
  if (hearts.has(code)) return;
  const t = setInterval(() => {
    const subs = broadcasters.get(code);
    if (!subs || subs.size === 0) {
      clearInterval(t);
      hearts.delete(code);
      return;
    }
    for (const s of subs) {
      try {
        s.controller.enqueue(HEARTBEAT);
      } catch {
        subs.delete(s);
      }
    }
  }, SSE_HEARTBEAT_MS);
  if (typeof (t as { unref?: () => void }).unref === 'function') (t as { unref: () => void }).unref();
  hearts.set(code, t);
}

export function broadcast(code: string): void {
  const subs = broadcasters.get(code);
  if (!subs || subs.size === 0) return;
  for (const sub of subs) {
    const snap = snapshot(code, sub.playerId);
    if (!snap) continue;
    const payload = encoder.encode(`event: state\ndata: ${JSON.stringify(snap)}\n\n`);
    try {
      sub.controller.enqueue(payload);
    } catch {
      subs.delete(sub);
    }
  }
}

export function subscriberCount(code: string): number {
  return broadcasters.get(code)?.size ?? 0;
}

export function createSseResponse(
  code: string,
  request: Request,
  playerId: string | null,
): Response {
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const sub: Subscriber = { controller, playerId };
      let set = broadcasters.get(code);
      if (!set) {
        set = new Set();
        broadcasters.set(code, set);
      }
      set.add(sub);
      ensureHeartbeat(code);

      const initial = snapshot(code, playerId);
      if (initial) {
        const payload = encoder.encode(`event: state\ndata: ${JSON.stringify(initial)}\n\n`);
        controller.enqueue(payload);
      }

      const onAbort = () => {
        const s = broadcasters.get(code);
        if (s) {
          s.delete(sub);
          if (s.size === 0) broadcasters.delete(code);
        }
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };
      request.signal.addEventListener('abort', onAbort);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
