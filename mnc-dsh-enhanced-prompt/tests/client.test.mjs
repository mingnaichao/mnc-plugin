import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = fs.readFileSync(path.join(root, 'client.js'), 'utf8');

function loadClient() {
  let definition;
  const listeners = new Map();
  const styles = [];
  const document = {
    createElement(tag) {
      assert.equal(tag, 'style');
      return { dataset: {}, textContent: '', remove() { styles.pop(); } };
    },
    head: { append(node) { styles.push(node); } },
  };
  const windowObject = {
    __ModuleLoader__: { load(loaded) { definition = loaded; } },
    addEventListener(type, listener) { listeners.set(type, listener); },
    removeEventListener(type) { listeners.delete(type); },
  };
  const sandbox = {
    window: windowObject,
    document,
    navigator: { platform: 'MacIntel', userAgent: '' },
    fetch: async () => ({ ok: false, status: 503, json: async () => ({}) }),
    setTimeout,
    clearTimeout,
    AbortController,
    console,
  };
  vm.runInNewContext(source, sandbox, { filename: 'client.js' });
  assert.equal(definition?.id, 'mnc-dsh-enhanced-prompt');
  const React = {
    createElement() { return { type: 'div' }; },
    useEffect() {},
    useRef(initial) { return { current: initial }; },
    useState(initial) { return [initial, () => {}]; },
  };
  const plugin = definition.factory((name) => {
    if (name === 'react') return React;
    throw new Error(`unexpected module request: ${name}`);
  });
  return { plugin, listeners, styles, windowObject };
}

test('client module registers the expected module id and plugin shape', () => {
  const { plugin } = loadClient();
  assert.equal(plugin.name, 'mnc-dsh-enhanced-prompt');
  assert.deepEqual([...plugin.inject], ['slots', 'locale', 'remote', 'remote.session']);
  assert.equal(typeof plugin.apply, 'function');
});

test('restore text and model markers keep chips and a claimed command as editor structure', () => {
  const { plugin } = loadClient();
  const { textWithoutShell, stripChipLabels, draftForModel, planDraftReplacement } = plugin.__testing;
  const before = '请对比 @a.pdf 和 @b.pdf 的差异';
  const occurrences = [
    { offset: before.indexOf('@a.pdf'), length: '@a.pdf'.length, clipboardText: '@a.pdf' },
    { offset: before.indexOf('@b.pdf'), length: '@b.pdf'.length, clipboardText: '@b.pdf' },
  ];
  assert.equal(stripChipLabels(before, occurrences), '请对比  和  的差异');
  assert.equal(textWithoutShell(before, occurrences, ''), '请对比  和  的差异');

  const withCommand = `/plan ${before}`;
  const commandOccurrences = occurrences.map((entry) => ({ ...entry, offset: entry.offset + '/plan '.length }));
  assert.equal(textWithoutShell(withCommand, commandOccurrences, '/plan '), '请对比  和  的差异');
  assert.equal(
    draftForModel(withCommand, commandOccurrences, '/plan '),
    '请对比 [附件1: a.pdf] 和 [附件2: b.pdf] 的差异',
  );
  const plan = planDraftReplacement(withCommand, commandOccurrences, '/plan ');
  assert.ok(plan.segments.length >= 3);
  assert.equal(plan.chipCount, 3);
});

test('shortcut matching supports Mod, explicit modifiers, F-keys and rejects mismatches', () => {
  const { plugin } = loadClient();
  const { matchesShortcut } = plugin.__testing;
  const modShiftE = { key: 'E', ctrlKey: false, metaKey: true, altKey: false, shiftKey: true };
  assert.equal(matchesShortcut(modShiftE, 'Mod+Shift+E'), true);
  assert.equal(matchesShortcut({ ...modShiftE, metaKey: false, ctrlKey: true }, 'Mod+Shift+E'), false);
  assert.equal(matchesShortcut({ key: 'E', ctrlKey: true, metaKey: false, altKey: true, shiftKey: false }, 'Ctrl+Alt+E'), true);
  assert.equal(matchesShortcut({ key: 'F12', ctrlKey: false, metaKey: true, altKey: false, shiftKey: false }, 'Mod+F12'), true);
  assert.equal(
    matchesShortcut({ key: '®', code: 'KeyR', ctrlKey: false, metaKey: true, altKey: true, shiftKey: false }, 'Mod+Alt+R'),
    true,
  );
  assert.equal(
    matchesShortcut({ key: 'r', code: 'KeyR', ctrlKey: true, metaKey: false, altKey: true, shiftKey: false }, 'Mod+Alt+R'),
    false,
  );
  assert.equal(matchesShortcut(modShiftE, 'Mod+Shift+Q'), false);
  assert.equal(matchesShortcut(modShiftE, 'Mod+Shift'), false);
});

test('whale-tail keeps the reference contour and the busy state fills it progressively', () => {
  const { plugin } = loadClient();
  const { WHALE_TAIL_PATH, WHALE_SILHOUETTE_PATH, WHALE_VIEWBOX } = plugin.__testing;
  assert.equal(WHALE_VIEWBOX, '20 40 300 240');
  assert.equal(
    createHash('sha256').update(WHALE_TAIL_PATH).digest('hex'),
    '5c2a32f0faa86d1b8d338d011429e19c7542ff638a3872775f6bc638dce55122',
  );
  assert.equal(
    createHash('sha256').update(WHALE_SILHOUETTE_PATH).digest('hex'),
    '62eea1d455f319f228b251510b799fa396b3723c1f6555e29e7cadbd06231028',
  );
  assert.doesNotMatch(source, /mnc-dep-twist|TWIST_FRAMES|twistKeyframesRule/);
  assert.match(source, /tail\(WHALE_TAIL_PATH\)/);
  assert.match(source, /tail\(WHALE_SILHOUETTE_PATH\)/);
  assert.match(source, /className: 'mnc-dep_busyFill'/);
});

test('client exposes four canonical modes, namespaced ids and migration aliases', () => {
  const { plugin } = loadClient();
  const { canonicalRuleSet, RULE_IDS, DEFAULT_PREFS } = plugin.__testing;
  const intentFirst = 'mnc-dsh-enhanced-prompt:intent-first';
  assert.equal(RULE_IDS.length, 4);
  assert.equal(RULE_IDS[0], 'balanced');
  assert.deepEqual([...RULE_IDS].slice(3), [intentFirst]);
  assert.equal(canonicalRuleSet('intent-first'), intentFirst);
  assert.equal(canonicalRuleSet('mnc-intent-first'), intentFirst);
  assert.equal(canonicalRuleSet(intentFirst), intentFirst);
  assert.equal(canonicalRuleSet('workbuddy'), null);
  assert.equal(canonicalRuleSet('mnc-workbuddy'), null);
  assert.equal(canonicalRuleSet('mnc-dsh-enhanced-prompt:workbuddy'), null);
  assert.equal(canonicalRuleSet('legacy'), 'minimal');
  assert.equal(canonicalRuleSet('unknown'), null);

  assert.equal(DEFAULT_PREFS['mncDshEnhancedPromptRuleSet'], 'balanced');
  assert.equal(DEFAULT_PREFS['mncDshEnhancedPromptShortcutEnabled'], true);
  assert.equal(DEFAULT_PREFS['mncDshEnhancedPromptShortcut'], 'Mod+Shift+E');
  assert.equal(DEFAULT_PREFS['mncDshEnhancedPromptRuleShortcutEnabled'], true);
  assert.equal(DEFAULT_PREFS['mncDshEnhancedPromptRuleShortcut'], 'Mod+Alt+R');
});

test('empty or whitespace-only input has no enhanceable draft', () => {
  const { plugin } = loadClient();
  const { isDraftPresent } = plugin.__testing;
  assert.equal(isDraftPresent(''), false);
  assert.equal(isDraftPresent('   '), false);
  assert.equal(isDraftPresent('\n\t  '), false);
  assert.equal(isDraftPresent(null), false);
  assert.equal(isDraftPresent(undefined), false);
  assert.equal(isDraftPresent(42), false);
  assert.equal(isDraftPresent('请整理这个需求'), true);
  assert.equal(isDraftPresent('  x  '), true);
});

test('context availability no longer renders a separate dot', () => {
  assert.doesNotMatch(source, /mnc-dep_contextDot/);
  const { plugin } = loadClient();
  const { DICTIONARIES } = plugin.__testing;
  assert.doesNotMatch(DICTIONARIES.zh['settings.context.hint'], /蓝点/);
  assert.doesNotMatch(DICTIONARIES.en['settings.context.hint'], /blue dot/i);
});

test('mode hints explain what each mode does and when to use it', () => {
  const { plugin } = loadClient();
  const { DICTIONARIES } = plugin.__testing;
  assert.match(DICTIONARIES.zh['rules.balancedHint'], /日常/);
  assert.match(DICTIONARIES.zh['rules.minimalHint'], /润色/);
  assert.match(DICTIONARIES.zh['rules.technicalHint'], /代码/);
  assert.match(DICTIONARIES.zh['rules.intentFirstHint'], /模糊/);
  assert.match(DICTIONARIES.zh['settings.rules.hint'], /日常默认用均衡/);
  assert.match(DICTIONARIES.zh['settings.rules.hint'], /小幅润色用简洁/);
  assert.match(DICTIONARIES.zh['settings.rules.hint'], /代码与工程需求用技术/);
  assert.match(DICTIONARIES.zh['settings.rules.hint'], /完整执行说明用意图优先/);

  assert.match(DICTIONARIES.en['rules.balancedHint'], /everyday/i);
  assert.match(DICTIONARIES.en['rules.minimalHint'], /polish/i);
  assert.match(DICTIONARIES.en['rules.technicalHint'], /code/i);
  assert.match(DICTIONARIES.en['rules.intentFirstHint'], /thin draft|execution brief/i);
  assert.match(DICTIONARIES.en['settings.rules.hint'], /Balanced for everyday use/);
  assert.match(DICTIONARIES.en['settings.rules.hint'], /Intent-first for vague drafts/);
});

test('mode menu rows expose their explanation and recommended scenario as a hover hint', () => {
  assert.match(source, /hint: t\(RULE_HINT_KEYS\[id\]\)/);
  assert.match(source, /'aria-describedby': `mnc-dep-rule-tip-\$\{index\}`/);
  assert.match(source, /className: 'mnc-dep_ruleHint'/);
  assert.match(source, /role: 'tooltip', className: 'mnc-dep_ruleTip'/);
});

test('intent-first uses MNC as its mode abbreviation', () => {
  const { plugin } = loadClient();
  const { DICTIONARIES } = plugin.__testing;
  assert.equal(DICTIONARIES.zh['rules.abbr.intentFirst'], 'MNC');
  assert.equal(DICTIONARIES.en['rules.abbr.intentFirst'], 'MNC');
});

test('zh/en dictionaries stay in parity and every literal t() key is translated', () => {
  const { plugin } = loadClient();
  const { DICTIONARIES } = plugin.__testing;
  assert.deepEqual(Object.keys(DICTIONARIES.zh).sort(), Object.keys(DICTIONARIES.en).sort());
  const literalKeys = new Set([...source.matchAll(/\bt\('([^']+)'/g)].map((match) => match[1]));
  assert.ok(literalKeys.has('rules.menu'));
  assert.ok(literalKeys.has('settings.ruleShortcut.title'));
  for (const key of literalKeys) {
    assert.equal(typeof DICTIONARIES.zh[key], 'string', `missing zh key: ${key}`);
    assert.equal(typeof DICTIONARIES.en[key], 'string', `missing en key: ${key}`);
  }
});

test('busy state exposes only the stop wording', () => {
  const { plugin } = loadClient();
  const { DICTIONARIES } = plugin.__testing;
  assert.equal(DICTIONARIES.zh['state.busy'], '点击停止');
  assert.equal(DICTIONARIES.zh['label.busy'], '点击停止');
  assert.equal(DICTIONARIES.en['state.busy'], 'Click to stop');
  assert.equal(DICTIONARIES.en['label.busy'], 'Click to stop');
  assert.equal(DICTIONARIES.zh['state.unchanged'], '无需改动');
  assert.equal(DICTIONARIES.en['state.unchanged'], 'No changes needed');
});

test('task store keeps enhance and rule-menu triggers separate per session', () => {
  const { plugin } = loadClient();
  const store = plugin.__testing.createTaskStore();
  const log = [];
  const detachEnhance = store.attach('s1', () => { log.push('enhance'); return true; });
  const opener = () => { log.push('menu'); return true; };
  const detachMenu = store.attachRuleMenu('s1', opener);
  assert.equal(store.activeTrigger()(), true);
  assert.equal(store.activeRuleMenu()(), true);
  assert.deepEqual(log, ['enhance', 'menu']);

  detachMenu();
  assert.equal(store.activeRuleMenu(), undefined);
  assert.equal(typeof store.activeTrigger(), 'function');
  detachEnhance();
  assert.equal(store.activeTrigger(), undefined);
});

test('client apply registers only mnc-prefixed locale and slot ids, and installs scoped styles', () => {
  const { plugin, listeners, styles } = loadClient();
  const registrations = [];
  const dictionaryRegistrations = [];
  const effects = [];
  const injected = [];
  const ctx = {
    effect(fn, label) {
      effects.push(label);
      return fn();
    },
    inject(names, callback) {
      injected.push(names);
      // Simulate a host without the optional remote.models service.
      return undefined;
    },
    locale: {
      bind(namespace) {
        assert.equal(namespace, 'mnc-dsh-enhanced-prompt');
        return (key) => key;
      },
      register(namespace, dictionaries) {
        dictionaryRegistrations.push({ namespace, dictionaries });
        return () => {};
      },
    },
    slots: {
      inject(slotName, callback) { callback(); },
      register(options, component) {
        registrations.push({ options, component });
        return () => {};
      },
    },
    remote: { session: {} },
  };

  plugin.apply(ctx);

  assert.deepEqual(injected.map((names) => [...names]), [['remote.models']]);
  assert.equal(dictionaryRegistrations.length, 1);
  assert.equal(dictionaryRegistrations[0].namespace, 'mnc-dsh-enhanced-prompt');
  assert.equal(dictionaryRegistrations[0].dictionaries.zh['nav'], '提示词增强（MNC）');
  assert.equal(dictionaryRegistrations[0].dictionaries.en['nav'], 'MNC prompt enhance');
  assert.equal(dictionaryRegistrations[0].dictionaries.zh['rules.intentFirst'], '意图优先');
  assert.equal(dictionaryRegistrations[0].dictionaries.en['rules.intentFirst'], 'Intent-first');
  assert.equal(dictionaryRegistrations[0].dictionaries.zh['state.status.intentFirst'], '已用「意图优先」模式增强 · 可点击回退');
  assert.equal(dictionaryRegistrations[0].dictionaries.zh['rules.workbuddy'], undefined);
  assert.equal(dictionaryRegistrations[0].dictionaries.en['settings.ruleShortcut.title'], 'Enable mode-switch shortcut');

  assert.equal(registrations.length, 2);
  const control = registrations.find((entry) => entry.options.name === 'conversation.input.right');
  const settings = registrations.find((entry) => entry.options.name === 'settings.section');
  assert.ok(control);
  assert.ok(settings);
  assert.equal(control.options.locale, 'mnc-dsh-enhanced-prompt');
  assert.equal(settings.options.locale, 'mnc-dsh-enhanced-prompt');
  assert.match(control.options.id, /^mnc-dsh-enhanced-prompt:/);
  assert.match(settings.options.id, /^mnc-dsh-enhanced-prompt:/);
  assert.equal(typeof control.component, 'function');
  assert.equal(typeof settings.component, 'function');

  assert.ok(styles.length >= 1);
  assert.match(styles[0].textContent, /\.mnc-dep_button\{/);
  assert.match(styles[0].textContent, /\.mnc-dep_badge\{position:absolute;right:-5px;top:-5px/);
  assert.match(styles[0].textContent, /\.mnc-dep_tail\{[^}]*transform:translateY\(-1px\)/);
  assert.match(styles[0].textContent, /\.mnc-dep_ruleMenu\{[^}]*background:var\(--dsw-menu-surface-fill/);
  assert.match(styles[0].textContent, /\.mnc-dep_ruleMenu\{[^}]*backdrop-filter:var\(--dsw-menu-backdrop-filter\)/);
  assert.match(styles[0].textContent, /\.mnc-dep_ruleItem:hover,\.mnc-dep_ruleItem\[data-active="true"\]\{background:var\(--dsw-alias-interactive-bg-hover/);
  assert.match(styles[0].textContent, /\.mnc-dep_ruleLabel\{flex:0 1 auto/);
  assert.match(styles[0].textContent, /\.mnc-dep_ruleAbbr\{flex:0 0 auto;margin-left:auto/);
  assert.match(styles[0].textContent, /\.mnc-dep_ruleHint:hover ~ \.mnc-dep_ruleTip\{opacity:1;visibility:visible\}/);
  assert.match(styles[0].textContent, /\.mnc-dep_ruleTip\{[^}]*background:var\(--dsw-alias-tooltip-bg\)/);
  assert.match(styles[0].textContent, /@keyframes mnc-dep-tail-fill/);
  assert.match(styles[0].textContent, /\.mnc-dep_busyFill\{[^}]*animation:mnc-dep-tail-fill 1600ms ease-in-out infinite/);
  assert.match(styles[0].textContent, /@keyframes mnc-dep-tail-fill\{0%\{clip-path:inset\(0 100% 0 0\);opacity:1\}/);
  assert.doesNotMatch(styles[0].textContent, /\.mnc-dep_busyTail \.mnc-dep_tail:first-child\{opacity/);
  assert.doesNotMatch(styles[0].textContent, /mnc-dep-twist/);
  assert.match(styles[0].textContent, /animation:mnc-dep-status 2600ms ease forwards/);
  assert.ok(listeners.has('keydown'));
  assert.ok(effects.every((label) => typeof label === 'string' && label.startsWith('mnc-dsh-enhanced-prompt')));
});
