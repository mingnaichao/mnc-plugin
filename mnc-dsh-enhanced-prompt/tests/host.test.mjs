import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  CONFIG_KEYS as K,
  Config,
  ROUTE_BASE,
  buildSettingsPatch,
  classifyEnhancementOutput,
  collectHistory,
  enhance,
  isShortcutCombo,
  looksLikeQuestion,
  normalizeOutput,
  resolveConfig,
  validateDraft,
} from '../index.js';
import {
  INTENT_FIRST_RULE_SET,
  MNC_INTENT_FIRST_RULES,
  RULE_SET_IDS,
  buildSystemPrompt,
  canonicalRuleSet,
  normalizeRuleSet,
} from '../rules.mjs';
import { createRuntime, draftOf, postEnhance, request } from './helpers.mjs';

test('all Config fields and resolved keys use the plugin prefix', () => {
  const keys = Object.keys(Config.dict);
  assert.deepEqual(keys, Object.values(K).slice(0, keys.length));
  assert.ok(keys.every((key) => key.startsWith('mncDshEnhancedPrompt')));
  assert.equal(K.ruleSet, 'mncDshEnhancedPromptRuleSet');
  assert.equal(K.timeoutMs, 'mncDshEnhancedPromptTimeoutMs');
});

test('config defaults and validation fall back safely', () => {
  const defaults = resolveConfig();
  assert.equal(defaults.ruleSet, 'balanced');
  assert.equal(defaults.referenceContext, true);
  assert.equal(defaults.shortcutEnabled, true);
  assert.equal(defaults.shortcut, 'Mod+Shift+E');
  assert.equal(defaults.ruleShortcutEnabled, true);
  assert.equal(defaults.ruleShortcut, 'Mod+Alt+R');
  assert.equal(defaults.maxDraftChars, 8000);
  assert.equal(defaults.maxOutputChars, 12000);
  const resolved = resolveConfig({
    [K.ruleSet]: 'intent-first',
    [K.maxDraftChars]: 10,
    [K.maxOutputChars]: 5,
    [K.referenceContext]: false,
    [K.useCustomModel]: true,
    [K.provider]: '  mock  ',
    [K.model]: '  model-a  ',
    [K.timeoutMs]: -1,
  });
  assert.equal(resolved.ruleSet, INTENT_FIRST_RULE_SET);
  assert.equal(resolved.maxDraftChars, 10);
  assert.equal(resolved.maxOutputChars, 5);
  assert.equal(resolved.referenceContext, false);
  assert.equal(resolved.useCustomModel, true);
  assert.equal(resolved.provider, 'mock');
  assert.equal(resolved.model, 'model-a');
  assert.equal(resolved.timeoutMs, 90000);
  assert.equal(resolveConfig({ [K.ruleSet]: 'workbuddy' }).ruleSet, 'balanced');
});

test('rule set aliases resolve and invalid ids fall back', () => {
  assert.equal(canonicalRuleSet('legacy'), 'minimal');
  assert.equal(canonicalRuleSet('intent-first'), INTENT_FIRST_RULE_SET);
  assert.equal(canonicalRuleSet('mnc-intent-first'), INTENT_FIRST_RULE_SET);
  assert.equal(canonicalRuleSet(INTENT_FIRST_RULE_SET), INTENT_FIRST_RULE_SET);
  assert.equal(canonicalRuleSet('workbuddy'), null);
  assert.equal(canonicalRuleSet('mnc-workbuddy'), null);
  assert.equal(canonicalRuleSet('mnc-dsh-enhanced-prompt:workbuddy'), null);
  assert.equal(canonicalRuleSet('nope'), null);
  assert.equal(normalizeRuleSet('nope', 'technical'), 'technical');
  assert.equal(normalizeRuleSet('nope'), 'balanced');
  assert.equal(RULE_SET_IDS.length, 4);
  assert.equal(RULE_SET_IDS[0], 'balanced');
  assert.deepEqual(RULE_SET_IDS.slice(3), [INTENT_FIRST_RULE_SET]);
});

test('draft validation distinguishes non-text, empty, overlong and valid input', () => {
  assert.equal(validateDraft(123, 10).code, 'DRAFT_INVALID');
  assert.equal(validateDraft(null, 10).code, 'DRAFT_INVALID');
  assert.equal(validateDraft({ draft: 'x' }, 10).code, 'DRAFT_INVALID');
  assert.equal(validateDraft(undefined, 10).code, 'DRAFT_INVALID');
  assert.equal(validateDraft('', 10).code, 'DRAFT_EMPTY');
  assert.equal(validateDraft(' \n\t ', 10).code, 'DRAFT_EMPTY');
  const tooLong = validateDraft('x'.repeat(11), 10);
  assert.equal(tooLong.code, 'DRAFT_TOO_LONG');
  assert.equal(tooLong.limit, 10);
  assert.equal(validateDraft('😀'.repeat(10), 10).ok, true);
  assert.equal(validateDraft('😀'.repeat(11), 10).code, 'DRAFT_TOO_LONG');
  assert.equal(validateDraft('hello', 10).ok, true);
});

test('normalization and tagged-output parsing handle fences, bold tags, plain text and clarifications', () => {
  assert.equal(normalizeOutput('  ```markdown\nENHANCED\nUse a table.\n```  '), 'ENHANCED\nUse a table.');
  assert.equal(normalizeOutput('Enhanced prompt:\nImprove the request.'), 'Improve the request.');
  assert.equal(normalizeOutput('x\uFFFCy'), 'xy');
  const tagged = classifyEnhancementOutput('**ENHANCED**\nUse a table.');
  assert.equal(tagged.kind, 'enhanced');
  assert.equal(tagged.text, 'Use a table.');
  const unchanged = classifyEnhancementOutput('UNCHANGED: keep this');
  assert.equal(unchanged.kind, 'unchanged');
  assert.equal(unchanged.text, 'keep this');
  const clarify = classifyEnhancementOutput('CLARIFY\nWhich format?');
  assert.equal(clarify.kind, 'clarify');
  const plain = classifyEnhancementOutput('Use a table.');
  assert.equal(plain.kind, 'enhanced');
  assert.equal(plain.text, 'Use a table.');
  assert.equal(looksLikeQuestion('Which format should I use? Please confirm.'), true);
  assert.equal(looksLikeQuestion('Write the report and confirm the date with the client.'), false);
});

test('every rule set includes preservation rules, no-question rules and the shared output contract', () => {
  for (const id of RULE_SET_IDS) {
    const prompt = buildSystemPrompt(id, false);
    assert.match(prompt, /Never answer or execute the draft/);
    assert.match(prompt, /Do not weaken, strengthen, contradict, or omit/);
    assert.match(prompt, /OUTPUT CONTRACT/);
    assert.match(prompt, /ENHANCED/);
    assert.match(prompt, /UNCHANGED/);
    assert.match(prompt, /same language as the draft/);
    assert.match(prompt, /NO conversation history/);
  }
  assert.match(buildSystemPrompt('balanced', true), /JSON data/);
  assert.match(buildSystemPrompt('technical', false), /engineering, automation, and software tasks/);
  assert.match(buildSystemPrompt('minimal', false), /smallest useful rewrite/);
});

test('the intent-first mode embeds its reference rule body verbatim and adds the MNC preservation guard', () => {
  const hash = (text) => createHash('sha256').update(text).digest('hex');
  assert.equal(hash(MNC_INTENT_FIRST_RULES.join('\n')), '650946b94fe0c71ca34256369df94a5cfad7fec4d35fac9d17cfeca3c1b65f0d');

  const intentPrompt = buildSystemPrompt(INTENT_FIRST_RULE_SET, false);
  assert.ok(intentPrompt.startsWith(`${MNC_INTENT_FIRST_RULES.join('\n')}\n\n`));
  assert.match(intentPrompt, /Mandatory preservation rules:/);
  assert.match(intentPrompt, /Return exactly one tagged result/);
  assert.match(intentPrompt, /This request has NO conversation history/);
  assert.match(intentPrompt, /A dimension the executor would otherwise have to guess is delegated/);
  assert.doesNotMatch(intentPrompt, /This request has NO conversation history\. Use only the draft supplied with this request\./);

  const contextPrompt = buildSystemPrompt(INTENT_FIRST_RULE_SET, true);
  assert.match(contextPrompt, /A conversation history is supplied as DATA\./);
  assert.match(contextPrompt, /Never dump the history into the result/);
});

test('history collection keeps the newest turns within every budget', () => {
  const messages = [];
  for (let index = 0; index < 10; index += 1) {
    messages.push({ role: index % 2 === 0 ? 'user' : 'assistant', content: [{ type: 'text', text: `turn ${index} ` + 'x'.repeat(50) }] });
  }
  const history = collectHistory(messages, {
    historyMaxMessages: 3,
    historyMessageChars: 1000,
    historyTokenBudget: 10000,
  });
  assert.equal(history.turns.length, 3);
  assert.deepEqual(history.turns.map((turn) => turn.role), ['assistant', 'user', 'assistant']);
  assert.match(history.turns[2].text, /turn 9/);
  assert.equal(history.hasContext, true);
  assert.equal(history.truncated, true);

  const tiny = collectHistory(messages.slice(0, 1), {
    historyMaxMessages: 10,
    historyMessageChars: 1000,
    historyTokenBudget: 5,
  });
  assert.equal(tiny.turns.length, 1);
  assert.equal(tiny.hasContext, true);
  assert.equal(tiny.truncated, true);
  assert.ok(tiny.tokens <= 5);
});

test('apply registers only mnc-prefixed routes, slots-side effects and slash command', () => {
  const runtime = createRuntime();
  assert.ok(runtime.routes.has(ROUTE_BASE));
  assert.ok(runtime.routes.has(`${ROUTE_BASE}/settings`));
  assert.ok(runtime.routes.has(`${ROUTE_BASE}/context-status`));
  assert.equal(runtime.routes.has('/api/prompt-enhance'), false);
  assert.ok(runtime.commandDefinitions.has('mnc-enhance'));
  const command = runtime.commandDefinitions.get('mnc-enhance');
  assert.equal(command.definitionId, 'mnc-dsh-enhanced-prompt/enhance');
  assert.equal(command.input.attachments, false);
  assert.ok(runtime.effects.every((label) => label.startsWith('mnc-dsh-enhanced-prompt') || label.includes('route') || label.includes('on unload')));
});

test('successful enhancement returns the normalized text and reports rule/model/mode', async () => {
  const runtime = createRuntime({ reply: 'ENHANCED\nWrite a plan that keeps every constraint.' });
  const { status, body } = await postEnhance(runtime, { draft: 'write a plan' });
  assert.equal(status, 200);
  assert.equal(body.ok, true);
  assert.equal(body.kind, 'enhanced');
  assert.equal(body.text, 'Write a plan that keeps every constraint.');
  assert.equal(body.ruleSet, 'balanced');
  assert.equal(body.mode, 'plain');
  assert.equal(body.model, 'mock / mock-model');
  assert.equal(body.historyTurns, 0);
  assert.equal(runtime.calls.length, 1);
  const sent = runtime.calls[0].streamRequest;
  assert.match(sent.system, /Mandatory preservation rules/);
  assert.equal(sent.messages[0].role, 'user');
  const content = sent.messages[0].content[0].text;
  assert.match(content, /"write a plan"/);
  assert.equal(sent.signal instanceof AbortSignal, true);
});

test('empty, non-text, malformed, wrong-content-type and overlong requests fail before any model call', async () => {
  const runtime = createRuntime({ rawConfig: { [K.maxDraftChars]: 50 } });
  let result = await postEnhance(runtime, { draft: '   \n' });
  assert.equal(result.status, 200);
  assert.equal(result.body.ok, false);
  assert.equal(result.body.code, 'DRAFT_EMPTY');
  assert.match(result.body.message, /输入/);

  for (const draft of [null, 123, { text: 'x' }, ['x'], true]) {
    result = await postEnhance(runtime, { draft });
    assert.equal(result.body.ok, false);
    assert.equal(result.body.code, 'DRAFT_INVALID');
    assert.match(result.body.message, /字符串/);
  }
  result = await postEnhance(runtime, {});
  assert.equal(result.body.code, 'DRAFT_INVALID');
  result = await postEnhance(runtime, { draft: 'x'.repeat(51) });
  assert.equal(result.body.code, 'DRAFT_TOO_LONG');
  assert.equal(result.body.limit, 50);
  result = await postEnhance(runtime, '{not json');
  assert.equal(result.body.code, 'BAD_REQUEST');
  result = await postEnhance(runtime, []);
  assert.equal(result.body.code, 'BAD_REQUEST');
  result = await request(runtime, ROUTE_BASE, { method: 'POST', body: { draft: 'hello' }, headers: { 'content-type': 'text/plain' } });
  assert.equal(result.body.code, 'BAD_REQUEST');
  assert.equal(runtime.calls.length, 0);
});

test('UNCHANGED keeps the caller draft instead of model-provided text', async () => {
  const runtime = createRuntime({ reply: 'UNCHANGED\nthis text must not be written' });
  const { body } = await postEnhance(runtime, { draft: 'keep my exact wording' });
  assert.equal(body.ok, true);
  assert.equal(body.kind, 'unchanged');
  assert.equal(body.text, 'keep my exact wording');
});

test('a clarification reply triggers one concise retry and reports the rule actually used', async () => {
  const runtime = createRuntime({ replies: ['CLARIFY\nWhich format do you want?', 'ENHANCED\nUse Markdown and keep all facts.'] });
  const { body } = await postEnhance(runtime, { draft: 'write a report' });
  assert.equal(body.ok, true);
  assert.equal(body.kind, 'enhanced');
  assert.equal(body.ruleSet, 'minimal');
  assert.equal(body.guard, 'retry-minimal');
  assert.equal(runtime.calls.length, 2);
  assert.match(runtime.calls[1].streamRequest.system, /smallest useful rewrite/);
});

test('two clarifying replies fall back to an unchanged draft and never surface a question', async () => {
  const runtime = createRuntime({ replies: ['CLARIFY\nWhich one?', 'CLARIFY\nShould I pick A or B?'] });
  const { body } = await postEnhance(runtime, { draft: 'develop this' });
  assert.equal(body.ok, true);
  assert.equal(body.kind, 'unchanged');
  assert.equal(body.text, 'develop this');
  assert.equal(body.guard, 'question-dropped');
});

test('output over maxOutputChars fails without returning a truncated prompt', async () => {
  const runtime = createRuntime({ rawConfig: { [K.maxOutputChars]: 20 }, reply: 'ENHANCED\nThis is definitely longer than twenty characters.' });
  const { body } = await postEnhance(runtime, { draft: 'write' });
  assert.equal(body.ok, false);
  assert.equal(body.code, 'OUTPUT_TOO_LONG');
  assert.equal(body.limit, 20);
  assert.equal(body.text, undefined);
});

test('provider failure, empty output and timeout map to actionable envelopes', async () => {
  let runtime = createRuntime({
    replies: [{ chunks: [{ type: 'finish', reason: { kind: 'error', failure: { code: 'RATE_LIMIT', message: 'slow down' } } }] }],
  });
  let result = await postEnhance(runtime, { draft: 'hello' });
  assert.equal(result.body.ok, false);
  assert.equal(result.body.code, 'RATE_LIMIT');
  assert.match(result.body.message, /限流/);

  runtime = createRuntime({ reply: '' });
  result = await postEnhance(runtime, { draft: 'hello' });
  assert.equal(result.body.code, 'EMPTY');
  assert.match(result.body.message, /没有返回可用/);

  runtime = createRuntime({ rawConfig: { [K.timeoutMs]: 25 }, reply: { type: 'hang' } });
  result = await postEnhance(runtime, { draft: 'hello' });
  assert.equal(result.body.ok, false);
  assert.ok(['TIMEOUT', 'ABORTED'].includes(result.body.code));
  assert.match(result.body.message, /草稿保持不变/);

  runtime = createRuntime({ defaultModel: null });
  result = await postEnhance(runtime, { draft: 'hello' });
  assert.equal(result.body.code, 'NO_MODEL');
});

test('max-tokens and empty-reasoning responses retry with a larger budget', async () => {
  let runtime = createRuntime({
    replies: [
      { chunks: [{ type: 'text-delta', text: 'ENHANCED\npartial' }, { type: 'finish', reason: { kind: 'max-tokens' } }] },
      'ENHANCED\ncomplete rewrite',
    ],
  });
  let result = await postEnhance(runtime, { draft: 'hello' });
  assert.equal(result.body.ok, true);
  assert.equal(result.body.text, 'complete rewrite');
  assert.equal(runtime.calls.length, 2);
  assert.ok(runtime.calls[1].request.maxTokens > runtime.calls[0].request.maxTokens);

  runtime = createRuntime({
    replies: [
      { chunks: [{ type: 'reasoning-delta', text: 'thinking a lot' }, { type: 'finish', reason: { kind: 'stop' } }] },
      'ENHANCED\nfinished after thinking',
    ],
  });
  result = await postEnhance(runtime, { draft: 'hello' });
  assert.equal(result.body.ok, true);
  assert.equal(runtime.calls.length, 2);
});

test('context-aware requests include bounded history as data and select the session model', async () => {
  const runtime = createRuntime({
    sessions: {
      s1: {
        messages: [
          { role: 'user', content: [{ type: 'text', text: 'We agreed to use CSV and never delete source rows.' }] },
          { role: 'assistant', content: [{ type: 'text', text: 'Understood.' }] },
        ],
        selection: { lastUsed: { provider: 'mock', model: 'session-model' } },
      },
    },
    reply: 'ENHANCED\nExport the result as CSV and keep source rows untouched.',
  });
  const { body } = await postEnhance(runtime, { draft: 'Continue with this export', sessionId: 's1' });
  assert.equal(body.ok, true);
  assert.equal(body.mode, 'context');
  assert.equal(body.historyTurns, 2);
  assert.equal(body.historyTruncated, false);
  assert.ok(body.historyTokens > 0);
  assert.equal(runtime.calls[0].request.model, 'session-model');
  const sent = runtime.calls[0].streamRequest;
  assert.match(sent.system, /JSON data/);
  assert.match(sent.messages[0].content[1].text, /We agreed to use CSV/);

  const status = await request(runtime, `${ROUTE_BASE}/context-status?sessionId=s1`, { method: 'GET' });
  assert.equal(status.body.ok, true);
  assert.equal(status.body.hasContext, true);
  const unknown = await request(runtime, `${ROUTE_BASE}/context-status?sessionId=nope`, { method: 'GET' });
  assert.equal(unknown.body.hasContext, false);
});

test('referenceContext=false removes history and keeps the plain system prompt', async () => {
  const runtime = createRuntime({
    rawConfig: { [K.referenceContext]: false },
    sessions: { s1: [{ role: 'user', content: [{ type: 'text', text: 'Earlier instruction.' }] }] },
  });
  const { body } = await postEnhance(runtime, { draft: 'next step', sessionId: 's1' });
  assert.equal(body.mode, 'plain');
  assert.equal(body.historyTurns, 0);
  assert.equal(runtime.calls[0].streamRequest.messages[0].content.length, 1);
  assert.match(runtime.calls[0].streamRequest.system, /NO conversation history/);
});

test('settings GET exposes prefixed values and POST updates only prefixed volatile keys', async () => {
  const runtime = createRuntime();
  const get = await request(runtime, `${ROUTE_BASE}/settings`, { method: 'GET' });
  assert.equal(get.body.ok, true);
  assert.equal(get.body.values[K.ruleSet], 'balanced');
  assert.equal(get.body.values[K.maxDraftChars], undefined);
  assert.equal(Object.hasOwn(get.body.values, 'ruleSet'), false);

  const patch = {
    [K.useCustomModel]: true,
    [K.provider]: 'mock',
    [K.model]: 'custom-model',
    [K.ruleSet]: 'technical',
    [K.referenceContext]: false,
    [K.shortcutEnabled]: true,
    [K.shortcut]: 'Ctrl+Alt+E',
    [K.ruleShortcutEnabled]: false,
    [K.ruleShortcut]: 'Mod+Shift+R',
  };
  const post = await request(runtime, `${ROUTE_BASE}/settings`, { method: 'POST', body: patch });
  assert.equal(post.body.ok, true);
  assert.equal(post.body.values[K.ruleSet], 'technical');
  assert.equal(post.body.values[K.model], 'custom-model');
  assert.equal(post.body.values[K.ruleShortcutEnabled], false);
  assert.equal(post.body.values[K.ruleShortcut], 'Mod+Shift+R');
  assert.equal(runtime.settingsUpdates.length, 1);
  assert.equal(runtime.settingsUpdates[0].namespace, 'mnc-dsh-enhanced-prompt');
  assert.deepEqual(runtime.settingsUpdates[0].patch, patch);

  const after = await request(runtime, `${ROUTE_BASE}/settings`, { method: 'GET' });
  assert.equal(after.body.values[K.ruleSet], 'technical');
  assert.equal(after.body.values[K.provider], 'mock');
  assert.equal(after.body.values[K.ruleShortcut], 'Mod+Shift+R');
});

test('settings switch modes live, canonicalize reference aliases, and the next request uses the new prompt', async () => {
  const runtime = createRuntime({ replies: ['ENHANCED\nFirst rewrite.', 'ENHANCED\nSecond rewrite.'] });
  let response = await postEnhance(runtime, { draft: '整理这个需求' });
  assert.equal(response.body.ruleSet, 'balanced');

  const switched = await request(runtime, `${ROUTE_BASE}/settings`, { method: 'POST', body: { [K.ruleSet]: 'intent-first' } });
  assert.equal(switched.body.ok, true);
  assert.equal(switched.body.values[K.ruleSet], INTENT_FIRST_RULE_SET);
  assert.deepEqual(runtime.settingsUpdates[0].patch, { [K.ruleSet]: INTENT_FIRST_RULE_SET });

  response = await postEnhance(runtime, { draft: '整理这个需求' });
  assert.equal(response.body.ok, true);
  assert.equal(response.body.ruleSet, INTENT_FIRST_RULE_SET);
  assert.ok(runtime.calls[1].streamRequest.system.startsWith(`${MNC_INTENT_FIRST_RULES.join('\n')}\n\n`));
  assert.match(runtime.calls[1].streamRequest.system, /A dimension the executor would otherwise have to guess is delegated/);

  const removed = await request(runtime, `${ROUTE_BASE}/settings`, { method: 'POST', body: { [K.ruleSet]: 'workbuddy' } });
  assert.equal(removed.body.ok, false);
  assert.equal(removed.body.code, 'BAD_REQUEST');

  const listed = await request(runtime, `${ROUTE_BASE}/settings`, { method: 'GET' });
  assert.deepEqual(listed.body.ruleSets, [...RULE_SET_IDS]);
  assert.ok(listed.body.ruleSets.includes(INTENT_FIRST_RULE_SET));
  assert.equal(listed.body.ruleSets.length, 4);
  assert.equal(listed.body.ruleSets.includes('mnc-dsh-enhanced-prompt:workbuddy'), false);
});

test('the slash command honors the configured intent-first mode without changing its interface', async () => {
  const runtime = createRuntime({
    rawConfig: { [K.ruleSet]: INTENT_FIRST_RULE_SET },
    reply: 'ENHANCED\nIntent-first rewrite result.',
  });
  const command = runtime.commandDefinitions.get('mnc-enhance');
  const result = await command.handler({
    rawInput: '实现用户列表页',
    agent: { session: { id: 's1' } },
    signal: new AbortController().signal,
  });
  assert.deepEqual(result, { kind: 'success', text: 'Intent-first rewrite result.' });
  assert.ok(runtime.calls[0].streamRequest.system.startsWith(`${MNC_INTENT_FIRST_RULES.join('\n')}\n\n`));
});

test('a question-only reply under an adapted mode retries with the conservative MNC mode', async () => {
  const runtime = createRuntime({
    rawConfig: { [K.ruleSet]: INTENT_FIRST_RULE_SET },
    replies: ['CLARIFY\nWhich format?', 'ENHANCED\nUse a table and keep every number exactly.'],
  });
  const { body } = await postEnhance(runtime, { draft: '整理数据' });
  assert.equal(body.ok, true);
  assert.equal(body.kind, 'enhanced');
  assert.equal(body.ruleSet, 'minimal');
  assert.equal(body.guard, 'retry-minimal');
  assert.equal(runtime.calls.length, 2);
  assert.match(runtime.calls[1].streamRequest.system, /smallest useful rewrite/);
});

test('settings reject invalid values and missing services with explicit messages', async () => {
  const runtime = createRuntime();
  let result = await request(runtime, `${ROUTE_BASE}/settings`, { method: 'POST', body: { [K.ruleSet]: 'unknown' } });
  assert.equal(result.body.ok, false);
  assert.equal(result.body.code, 'BAD_REQUEST');
  assert.match(result.body.message, /balanced/);

  result = await request(runtime, `${ROUTE_BASE}/settings`, { method: 'POST', body: { [K.useCustomModel]: 'yes' } });
  assert.equal(result.body.ok, false);
  assert.match(result.body.message, /布尔值/);

  result = await request(runtime, `${ROUTE_BASE}/settings`, { method: 'POST', body: { [K.shortcut]: 'E' } });
  assert.equal(result.body.ok, false);

  result = await request(runtime, `${ROUTE_BASE}/settings`, { method: 'POST', body: { [K.ruleShortcut]: 'R' } });
  assert.equal(result.body.ok, false);

  result = await request(runtime, `${ROUTE_BASE}/settings`, { method: 'POST', body: { [K.shortcut]: 'Ctrl+Shift+E' } });
  assert.equal(result.body.ok, true);

  result = await request(runtime, `${ROUTE_BASE}/settings`, { method: 'POST', body: { [K.ruleShortcut]: 'Mod+Alt+R' } });
  assert.equal(result.body.ok, true);

  result = await request(runtime, `${ROUTE_BASE}/settings`, { method: 'POST', body: { somethingElse: 1 } });
  assert.equal(result.body.ok, false);

  const noService = createRuntime({ settingsService: null });
  result = await request(noService, `${ROUTE_BASE}/settings`, { method: 'POST', body: { [K.ruleSet]: 'minimal' } });
  assert.equal(result.body.ok, false);
  assert.equal(result.body.code, 'SETTINGS_UNAVAILABLE');
});

test('settings write failures are reported without claiming success', async () => {
  const runtime = createRuntime({ settingsUpdateError: new Error('revision conflict') });
  const result = await request(runtime, `${ROUTE_BASE}/settings`, { method: 'POST', body: { [K.ruleSet]: 'minimal' } });
  assert.equal(result.body.ok, false);
  assert.equal(result.body.code, 'SETTINGS_WRITE_FAILED');
  assert.match(result.body.message, /被修改/);
});

test('buildSettingsPatch accepts rule aliases and validates shortcuts', () => {
  assert.deepEqual(buildSettingsPatch({ [K.ruleSet]: 'legacy' }), { ok: true, patch: { [K.ruleSet]: 'minimal' } });
  assert.deepEqual(buildSettingsPatch({ [K.ruleSet]: 'intent-first' }), { ok: true, patch: { [K.ruleSet]: INTENT_FIRST_RULE_SET } });
  assert.equal(buildSettingsPatch({ [K.ruleSet]: 'workbuddy' }).ok, false);
  assert.equal(buildSettingsPatch({ [K.shortcut]: '' }).ok, true);
  assert.equal(buildSettingsPatch({ [K.shortcut]: 'Mod+Shift+E' }).ok, true);
  assert.equal(buildSettingsPatch({ [K.shortcut]: 'Mod+F12' }).ok, true);
  assert.equal(buildSettingsPatch({ [K.shortcut]: 'Shift' }).ok, false);
  assert.equal(buildSettingsPatch({ [K.shortcut]: 'Hyper+E' }).ok, false);
  assert.equal(buildSettingsPatch({ [K.shortcut]: 'Ctrl+Ctrl+E' }).ok, false);
  assert.equal(buildSettingsPatch({ [K.ruleShortcut]: '' }).ok, true);
  assert.equal(buildSettingsPatch({ [K.ruleShortcut]: 'Mod+Alt+R' }).ok, true);
  assert.equal(buildSettingsPatch({ [K.ruleShortcut]: 'R' }).ok, false);
  assert.equal(buildSettingsPatch({ [K.ruleShortcutEnabled]: false }).ok, true);
  assert.equal(isShortcutCombo('Mod+Shift+E'), true);
  assert.equal(isShortcutCombo(''), false);
});

test('slash command handles empty input and returned success text without sending', async () => {
  const runtime = createRuntime({ reply: 'ENHANCED\nA concrete plan.' });
  const command = runtime.commandDefinitions.get('mnc-enhance');
  const empty = await command.handler({ rawInput: '   ', agent: { session: { id: 's1' } } });
  assert.equal(empty.kind, 'error');
  assert.match(empty.text, /\/mnc-enhance/);
  assert.equal(runtime.calls.length, 0);

  const result = await command.handler({ rawInput: ' make a plan ', agent: { session: { id: 's1' } }, signal: new AbortController().signal });
  assert.deepEqual(result, { kind: 'success', text: 'A concrete plan.' });
  assert.equal(runtime.calls.length, 1);
});

test('slash command falls back when its primary name is already registered', () => {
  const runtime = createRuntime({ duplicateCommands: ['mnc-enhance'] });
  assert.equal(runtime.commandDefinitions.has('mnc-enhance'), false);
  assert.equal(runtime.commandDefinitions.has('mnc-dsh-enhanced-prompt'), true);
  assert.equal(runtime.registerCalls.length, 2);
});

test('a custom model pin overrides the session model only when both provider and model exist', async () => {
  const runtime = createRuntime({
    providers: ['mock', 'other'],
    outputCap: null,
    rawConfig: {
      [K.useCustomModel]: true,
      [K.provider]: 'other',
      [K.model]: 'other-model',
    },
    reply: draftOf('Pinned route output.'),
  });
  const { body } = await postEnhance(runtime, { draft: 'hello' });
  assert.equal(body.ok, true);
  assert.equal(runtime.calls[0].request.provider, 'other');
  assert.equal(runtime.calls[0].request.model, 'other-model');
  assert.equal(runtime.calls[0].request.maxTokens, 3500);
});

test('domain failures use HTTP 200 with ok:false so the browser can read the message', async () => {
  const runtime = createRuntime();
  const result = await postEnhance(runtime, { draft: '' });
  assert.equal(result.status, 200);
  assert.equal(result.body.ok, false);
  assert.equal(typeof result.body.message, 'string');
});

test('a caller abort stops the in-flight model request and returns ABORTED', async () => {
  const runtime = createRuntime({ reply: { type: 'hang' } });
  const scope = runtime.ctx.inject(['llm'], (injected) => injected);
  const controller = new AbortController();
  const pending = enhance(
    scope,
    resolveConfig({}),
    { draft: 'write a plan' },
    controller.signal,
    new AbortController().signal,
    new Map(),
  );
  setTimeout(() => controller.abort(), 15);
  const result = await pending;
  assert.equal(result.ok, false);
  assert.equal(result.code, 'ABORTED');
  assert.match(result.message, /已停止/);
});
