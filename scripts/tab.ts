/**
 * A tab in a Chromium browser that was started with a debugging port, for example
 *   "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --remote-debugging-port=9222 --user-data-dir=/tmp/almaty-chrome
 */
export interface Tab {
  size(width: number, height: number, density: number): Promise<void>;
  go(url: string): Promise<void>;
  /** runs an expression in the page and waits for its promise */
  run<T>(expression: string): Promise<T>;
  /** any other command of the Chrome DevTools protocol */
  send<T = Record<string, unknown>>(method: string, params?: object): Promise<T>;
  close(): Promise<void>;
}

interface Answer {
  id?: number;
  error?: { message: string };
  result?: { result?: { value?: unknown }; exceptionDetails?: { text: string; exception?: { description?: string } } };
}

export async function openTab(port: number): Promise<Tab> {
  const base = `http://127.0.0.1:${port}`;
  const made = await fetch(`${base}/json/new?about:blank`, { method: 'PUT' }).catch(() => {
    throw new Error(`No browser answers on port ${port}. Start one with --remote-debugging-port=${port}, see scripts/tab.ts`);
  });
  const { id, webSocketDebuggerUrl } = (await made.json()) as { id: string; webSocketDebuggerUrl: string };
  const socket = new WebSocket(webSocketDebuggerUrl);
  await new Promise((done, fail) => {
    socket.onopen = done;
    socket.onerror = fail;
  });
  const waiting = new Map<number, (a: Answer) => void>();
  socket.onmessage = (e) => {
    const answer = JSON.parse(String(e.data)) as Answer;
    if (answer.id) waiting.get(answer.id)?.(answer);
  };
  let count = 0;
  const send = async (method: string, params: object = {}): Promise<Answer> => {
    const number = ++count;
    const answer = await new Promise<Answer>((done) => {
      waiting.set(number, done);
      socket.send(JSON.stringify({ id: number, method, params }));
    });
    waiting.delete(number);
    if (answer.error) throw new Error(`${method}: ${answer.error.message}`);
    return answer;
  };
  await send('Page.enable');
  return {
    async size(width, height, density) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: density, mobile: width < 700, screenWidth: width, screenHeight: height });
      await send('Emulation.setTouchEmulationEnabled', { enabled: width < 700, maxTouchPoints: 5 });
    },
    async go(url) {
      await send('Page.navigate', { url });
    },
    async run<T>(expression: string) {
      const { result } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      const bad = result?.exceptionDetails;
      if (bad) throw new Error(bad.exception?.description ?? bad.text);
      return result?.result?.value as T;
    },
    async send<T>(method: string, params = {}) {
      return (await send(method, params)).result as T;
    },
    async close() {
      await fetch(`${base}/json/close/${id}`);
      socket.close();
    },
  };
}

/** Asks again until the page says yes. */
export async function until(tab: Tab, expression: string, seconds = 60): Promise<void> {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; ) {
    if (await tab.run<boolean>(`!!(${expression})`).catch(() => false)) return;
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Waited ${seconds} s for: ${expression}`);
}
