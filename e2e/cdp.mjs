import { spawn } from 'node:child_process';

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const randomPort = () => 9400 + Math.floor(Math.random() * 400);

export function launchBrowser({ executable, extensionDir, profileDir }) {
  const port = randomPort();
  const args = [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profileDir}`,
    `--load-extension=${extensionDir}`,
    `--disable-extensions-except=${extensionDir}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--use-mock-keychain',
    '--password-store=basic',
    '--window-size=1000,800',
    'about:blank',
  ];
  const child = spawn(executable, args, { stdio: 'ignore' });
  return { child, port };
}

export function stopBrowser(child) {
  return new Promise((resolve) => {
    if (child.exitCode !== null || child.signalCode !== null) {
      resolve();
      return;
    }
    child.once('exit', resolve);
    child.kill('SIGKILL');
  });
}

async function waitForVersionInfo(port) {
  for (let attempt = 0; attempt < 60; attempt++) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/version`);
      return await response.json();
    } catch {
      await sleep(200);
    }
  }
  throw new Error(`브라우저의 디버깅 포트 ${port}에 닿지 못했다`);
}

function describeException(details) {
  return details.exception?.description || details.text;
}

export async function connect(port) {
  const info = await waitForVersionInfo(port);
  const socket = new WebSocket(info.webSocketDebuggerUrl);
  await new Promise((resolve) => {
    socket.onopen = resolve;
  });

  let lastId = 0;
  const pending = new Map();
  const listeners = new Map();

  function send(method, params = {}, sessionId) {
    return new Promise((resolve, reject) => {
      const id = ++lastId;
      pending.set(id, { method, resolve, reject });
      const message = sessionId ? { id, method, params, sessionId } : { id, method, params };
      socket.send(JSON.stringify(message));
    });
  }

  function settle(message) {
    const call = pending.get(message.id);
    if (!call) return;
    pending.delete(message.id);
    if (message.error) call.reject(new Error(`${call.method} ${message.error.message}`));
    else call.resolve(message.result);
  }

  function dispatchEvent(message) {
    for (const handler of listeners.get(message.method) ?? []) {
      handler(message.params, message.sessionId);
    }
  }

  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.id !== undefined) settle(message);
    else dispatchEvent(message);
  };

  const on = (method, handler) => {
    listeners.set(method, [...(listeners.get(method) ?? []), handler]);
  };

  const targets = async () => (await send('Target.getTargets')).targetInfos;

  const attach = async (targetId) => {
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    return sessionId;
  };

  const openTarget = async (url) => {
    const { targetId } = await send('Target.createTarget', { url });
    return { targetId, sessionId: await attach(targetId) };
  };

  async function evaluate(where, expression) {
    const params = { expression, awaitPromise: true, returnByValue: true };
    if (where.contextId) params.contextId = where.contextId;
    const result = await send('Runtime.evaluate', params, where.sessionId);
    if (result.exceptionDetails) throw new Error(describeException(result.exceptionDetails));
    return result.result.value;
  }

  return {
    send,
    on,
    targets,
    attach,
    openTarget,
    evaluate,
    version: info.Browser,
    close: () => socket.close(),
  };
}
