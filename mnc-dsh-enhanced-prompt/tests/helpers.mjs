import { apply, CONFIG_KEYS as K, ROUTE_BASE } from '../index.js';

/**
 * Minimal Host runtime used by the tests. It mirrors the Cordis surfaces the
 * plugin touches: connection.fetch.register, effect, inject, get, llm, settings,
 * sessions, projections, commands and agentDefaultModel.
 */
export function createRuntime(options = {}) {
  const rawConfig = { ...(options.rawConfig ?? {}) };
  const routes = new Map();
  const disposers = [];
  const effectLabels = [];
  const calls = [];
  const settingsUpdates = [];
  const replyList = Array.isArray(options.replies)
    ? options.replies.slice()
    : [options.reply ?? 'ENHANCED\nRewrite the draft into a testable plan and keep every constraint.'];
  const providers = options.providers ?? ['mock'];
  const defaultModel = options.defaultModel === undefined ? { provider: 'mock', model: 'mock-model' } : options.defaultModel;
  let ctx;

  const sessions = new Map();
  for (const [sessionId, entry] of Object.entries(options.sessions ?? {})) {
    const data = Array.isArray(entry) ? { messages: entry } : entry;
    const session = {
      deriveMessages: () => data.messages ?? [],
      __selection: data.selection,
    };
    sessions.set(sessionId, session);
  }
  const sessionsService = {
    get(sessionId) { return sessions.get(sessionId); },
  };
  const sessionProjections = {
    snapshot(session) {
      return { values: { modelSelection: session?.__selection ?? (defaultModel === null ? {} : { lastUsed: defaultModel }) } };
    },
  };
  const settingsService = options.settingsService === null ? undefined : {
    async update(namespace, patch) {
      settingsUpdates.push({ namespace, patch });
      if (options.settingsUpdateError) throw options.settingsUpdateError;
      ctx.fiber.entry.options.config = { ...(ctx.fiber.entry.options.config ?? {}), ...patch };
    },
  };

  let replyIndex = 0;
  const nextReply = () => {
    const raw = replyList[Math.min(replyIndex, replyList.length - 1)];
    replyIndex += 1;
    if (raw !== null && typeof raw === 'object' && !Array.isArray(raw)) return raw;
    return { text: String(raw ?? '') };
  };
  const streamReply = async function* (entry, signal) {
    if (entry.type === 'hang') {
      await new Promise((resolve, reject) => {
        const onAbort = () => reject(signal?.reason ?? new DOMException('Aborted', 'AbortError'));
        if (signal?.aborted) onAbort();
        else signal?.addEventListener('abort', onAbort, { once: true });
      });
      return;
    }
    if (entry.throw) throw entry.throw;
    if (Array.isArray(entry.chunks)) {
      for (const chunk of entry.chunks) yield chunk;
      return;
    }
    if (typeof entry.text === 'string') yield { type: 'text-delta', text: entry.text };
    yield { type: 'finish', reason: entry.finish ?? { kind: 'stop' } };
  };

  const llm = options.llm === null ? undefined : {
    listProviders: () => providers.map((id) => ({ id })),
    resolveModelInfo: options.resolveModelInfo ?? (async () => (options.outputCap === null ? {} : { limits: { maxOutputTokens: options.outputCap ?? 4000 } })),
    async prepareCall(request, signal) {
      const call = { request, signal };
      return {
        config: { ...request },
        async* stream(streamRequest) {
          calls.push({ ...call, streamRequest });
          const entry = nextReply();
          yield* streamReply(entry, signal);
        },
      };
    },
  };

  const commandDefinitions = new Map();
  const registerCalls = [];
  const commands = options.commands === null ? undefined : {
    register(definition) {
      registerCalls.push(definition);
      if (Array.isArray(options.duplicateCommands) && options.duplicateCommands.includes(definition.name)) {
        throw new Error(`command "${definition.name}" is already registered`);
      }
      commandDefinitions.set(definition.name, definition);
      return () => commandDefinitions.delete(definition.name);
    },
  };

  ctx = {
    fiber: { entry: { options: { id: 'mnc-dsh-enhanced-prompt', config: rawConfig } } },
    logger: { warn() {} },
    connection: {
      fetch: {
        register(definition) {
          routes.set(definition.path, definition);
          return () => routes.delete(definition.path);
        },
      },
    },
    effect(fn, label) {
      effectLabels.push(label);
      const dispose = fn();
      if (typeof dispose === 'function') disposers.push(dispose);
      return dispose;
    },
    get(name) {
      switch (name) {
        case 'sessions': return sessionsService;
        case 'sessionProjections': return sessionProjections;
        case 'settings': return settingsService;
        case 'agentDefaultModel': return defaultModel === null ? undefined : { currentSelection: () => defaultModel };
        default: return undefined;
      }
    },
    inject(names, callback) {
      if (names.includes('llm') && llm === undefined) return undefined;
      if (names.includes('commands') && commands === undefined) return undefined;
      const scope = {
        ...ctx,
        connection: ctx.connection,
        effect: ctx.effect,
        get: ctx.get,
        fiber: ctx.fiber,
        llm,
        commands,
      };
      return callback(scope);
    },
  };

  apply(ctx, rawConfig);

  return {
    ctx,
    routes,
    effects: effectLabels,
    disposers,
    calls,
    settingsUpdates,
    commandDefinitions,
    registerCalls,
    llm,
    settingsService,
  };
}

export async function request(runtime, path, init = {}) {
  const routePath = path.split('?')[0];
  const definition = runtime.routes.get(routePath);
  if (definition === undefined) throw new Error(`No route registered for ${routePath}`);
  const headers = { ...(init.headers ?? {}) };
  const requestInit = { method: init.method ?? 'POST', headers };
  if (init.body !== undefined) {
    if (!Object.keys(headers).some((key) => key.toLowerCase() === 'content-type')) headers['content-type'] = 'application/json';
    requestInit.body = typeof init.body === 'string' ? init.body : JSON.stringify(init.body);
  }
  const response = await definition.fetch(new Request(`http://localhost${path}`, requestInit));
  let body;
  try { body = await response.json(); } catch { body = null; }
  return { status: response.status, body };
}

export async function postEnhance(runtime, payload, init = {}) {
  return request(runtime, ROUTE_BASE, { ...init, method: 'POST', body: payload });
}

export function draftOf(text) {
  return 'ENHANCED\n' + text;
}

export { K, ROUTE_BASE };
