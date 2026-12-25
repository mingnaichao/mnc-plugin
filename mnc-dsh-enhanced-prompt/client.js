window.__ModuleLoader__.load({
  id: 'mnc-dsh-enhanced-prompt',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useEffect, useRef, useState } = React;
    const createPortal = (() => {
      try {
        const dom = require('react-dom');
        if (typeof dom?.createPortal === 'function') return dom.createPortal.bind(dom);
        if (typeof dom?.default?.createPortal === 'function') return dom.default.createPortal.bind(dom.default);
      } catch {
        // A host without react-dom keeps the menu in place; still usable, just positioned in the composer tree.
      }
      return null;
    })();

    const PLUGIN_ID = 'mnc-dsh-enhanced-prompt';
    const API_BASE = '/api/mnc-dsh-enhanced-prompt';
    const NS = PLUGIN_ID;

    // MIT-licensed whale-tail contour used for the idle mark and the busy fill animation.
    // Copied unchanged from dsh-prompt-rewriter v1.14.0, which attributes it to
    // 01Virex (MIT). See NOTICE.md for the full upstream license.
    const WHALE_VIEWBOX = "20 40 300 240";
    const WHALE_TAIL_PATH = "M88 84 L93 73 L101 68 L112 68 L125 74 L159 84 L163 87 L168 88 L169 90 L176 93 L179 97 L181 97 L197 118 L233 120 L247 124 L260 130 L285 136 L290 140 L293 146 L292 159 L287 168 L277 178 L262 187 L238 193 L206 195 L202 196 L198 200 L196 205 L196 217 L200 239 L201 262 L196 269 L189 269 L185 266 L184 263 L183 239 L179 217 L180 200 L185 189 L190 184 L201 179 L239 176 L257 171 L267 165 L273 159 L276 151 L262 148 L232 137 L192 134 L184 129 L175 115 L167 107 L160 104 L159 102 L123 91 L111 85 L105 85 L105 98 L112 115 L125 130 L127 130 L135 139 L140 141 L156 156 L163 171 L162 191 L145 231 L139 264 L135 269 L127 269 L124 267 L122 262 L126 238 L132 218 L143 195 L147 176 L143 166 L122 148 L120 148 L104 132 L104 130 L95 119 L89 104 Z";
    const WHALE_SILHOUETTE_PATH = "M88 84 L93 73 L101 68 L112 68 L125 74 L159 84 L163 87 L168 88 L169 90 L176 93 L179 97 L181 97 L197 118 L233 120 L247 124 L260 130 L285 136 L290 140 L293 146 L292 159 L287 168 L277 178 L262 187 L238 193 L206 195 L202 196 L198 200 L196 205 L196 217 L200 239 L201 262 L196 269 L189 269 L135 269 L127 269 L124 267 L122 262 L126 238 L132 218 L143 195 L147 176 L143 166 L122 148 L120 148 L104 132 L104 130 L95 119 L89 104 Z";
    const TAIL_FILL_DURATION_MS = 1600;
    const STATUS_VISIBLE_MS = 2600;

    /** Config keys shared with host/index.js. Every key is prefixed. */
    const K = Object.freeze({
      useCustomModel: 'mncDshEnhancedPromptUseCustomModel',
      provider: 'mncDshEnhancedPromptProvider',
      model: 'mncDshEnhancedPromptModel',
      ruleSet: 'mncDshEnhancedPromptRuleSet',
      referenceContext: 'mncDshEnhancedPromptReferenceContext',
      shortcutEnabled: 'mncDshEnhancedPromptShortcutEnabled',
      shortcut: 'mncDshEnhancedPromptShortcut',
      ruleShortcutEnabled: 'mncDshEnhancedPromptRuleShortcutEnabled',
      ruleShortcut: 'mncDshEnhancedPromptRuleShortcut',
    });
    const PREF_KEYS = Object.freeze([
      K.useCustomModel,
      K.provider,
      K.model,
      K.ruleSet,
      K.referenceContext,
      K.shortcutEnabled,
      K.shortcut,
      K.ruleShortcutEnabled,
      K.ruleShortcut,
    ]);
    const INTENT_FIRST_ID = 'mnc-dsh-enhanced-prompt:intent-first';
    const RULE_IDS = Object.freeze(['balanced', 'minimal', 'technical', INTENT_FIRST_ID]);
    const RULE_ALIASES = Object.freeze({
      legacy: 'minimal',
      'intent-first': INTENT_FIRST_ID,
      'mnc-intent-first': INTENT_FIRST_ID,
    });
    const RULE_LABEL_KEYS = Object.freeze({
      balanced: 'rules.balanced',
      minimal: 'rules.minimal',
      technical: 'rules.technical',
      [INTENT_FIRST_ID]: 'rules.intentFirst',
    });
    const RULE_HINT_KEYS = Object.freeze({
      balanced: 'rules.balancedHint',
      minimal: 'rules.minimalHint',
      technical: 'rules.technicalHint',
      [INTENT_FIRST_ID]: 'rules.intentFirstHint',
    });
    const RULE_ABBR_KEYS = Object.freeze({
      balanced: 'rules.abbr.balanced',
      minimal: 'rules.abbr.minimal',
      technical: 'rules.abbr.technical',
      [INTENT_FIRST_ID]: 'rules.abbr.intentFirst',
    });
    const STATUS_KEYS = Object.freeze({
      balanced: 'state.status.balanced',
      minimal: 'state.status.minimal',
      technical: 'state.status.technical',
      [INTENT_FIRST_ID]: 'state.status.intentFirst',
    });
    const DEFAULT_PREFS = Object.freeze({
      [K.useCustomModel]: false,
      [K.provider]: '',
      [K.model]: '',
      [K.ruleSet]: 'balanced',
      [K.referenceContext]: true,
      [K.shortcutEnabled]: true,
      [K.shortcut]: 'Mod+Shift+E',
      [K.ruleShortcutEnabled]: true,
      [K.ruleShortcut]: 'Mod+Alt+R',
    });

    const CSS = `
.mnc-dep_root{display:flex;flex:0 0 auto;align-items:center;position:relative;min-width:0;max-width:100%;margin-inline-end:6px;font-size:12px;line-height:1.4}
.mnc-dep_button{display:inline-flex;align-items:center;justify-content:center;position:relative;box-sizing:border-box;width:22px;height:22px;padding:0;border:0;border-radius:var(--dsw-radius-sm,6px);background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer;line-height:0}
.mnc-dep_button:hover:not(:disabled){background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.mnc-dep_button:disabled{opacity:.55;cursor:not-allowed}
.mnc-dep_button:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.mnc-dep_button[data-busy="true"]{color:var(--dsw-alias-brand-primary,#4176e6);cursor:progress}
.mnc-dep_button[data-state="undo"]{color:var(--dsw-alias-brand-primary,#4176e6)}
.mnc-dep_button[data-state="error"]{color:var(--dsw-alias-state-error-primary)}
.mnc-dep_tail{display:block;width:20px;height:16px;overflow:visible;color:currentColor;transform:translateY(-1px)}
.mnc-dep_busyTail{position:relative;display:block;width:20px;height:16px;overflow:visible;color:var(--dsw-alias-brand-primary,#4176e6)}
.mnc-dep_busyTail .mnc-dep_tail{position:absolute;inset:0;width:100%;height:100%}
.mnc-dep_busyFill{position:absolute;inset:0;overflow:hidden;animation:mnc-dep-tail-fill ${TAIL_FILL_DURATION_MS}ms ease-in-out infinite}
.mnc-dep_tail path{fill:currentColor;fill-rule:evenodd}
@keyframes mnc-dep-tail-fill{0%{clip-path:inset(0 100% 0 0);opacity:1}65%{clip-path:inset(0 0 0 0);opacity:1}85%{clip-path:inset(0 0 0 0);opacity:1}100%{clip-path:inset(0 0 0 0);opacity:0}}
@media (prefers-reduced-motion:reduce){.mnc-dep_busyFill{animation:none;clip-path:none}}
.mnc-dep_icon{display:block;width:15px;height:15px}
.mnc-dep_badge{position:absolute;right:-5px;top:-5px;z-index:3;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;min-width:13px;min-height:13px;width:max-content;height:13px;padding:0 2px;border:1px solid var(--dsw-alias-border-l1);border-radius:7px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font:inherit;font-size:9px;font-weight:500;line-height:11px;cursor:pointer}
.mnc-dep_badge:hover:not(:disabled){border-color:var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary)}
.mnc-dep_badge:disabled{opacity:.5;cursor:not-allowed}
.mnc-dep_badge:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4176e6);outline-offset:2px}
.mnc-dep_badge[aria-expanded="true"]{border-color:var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary)}
.mnc-dep_ruleMenu{position:fixed;z-index:10000;display:flex;flex-direction:column;gap:2px;box-sizing:border-box;width:240px;padding:6px;border:1px solid var(--dsw-alias-border-l2);border-radius:10px;background:var(--dsw-menu-surface-fill,var(--dsw-alias-bg-overlay));-webkit-backdrop-filter:var(--dsw-menu-backdrop-filter);backdrop-filter:var(--dsw-menu-backdrop-filter)}
.mnc-dep_ruleMenu:focus{outline:none}
.mnc-dep_ruleGroupLabel{padding:4px 8px 2px;color:var(--dsw-alias-label-secondary);font-size:10px;font-weight:600;line-height:1.4}
.mnc-dep_ruleItem{position:relative;display:flex;align-items:center;gap:8px;box-sizing:border-box;width:100%;height:30px;padding:0 8px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;text-align:left;cursor:pointer}
.mnc-dep_ruleItem:hover,.mnc-dep_ruleItem[data-active="true"]{background:var(--dsw-alias-interactive-bg-hover,var(--dsw-alias-bg-layer-2))}
.mnc-dep_ruleItem:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:-2px}
.mnc-dep_ruleMark{display:inline-block;flex:0 0 auto;width:10px;height:10px;color:var(--dsw-alias-brand-primary);font-size:10px;line-height:10px;text-align:center}
.mnc-dep_ruleLabel{flex:0 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mnc-dep_ruleHint{display:inline-flex;align-items:center;justify-content:center;flex:0 0 auto;box-sizing:border-box;width:14px;height:14px;margin:0;border:1px solid var(--dsw-alias-border-l2);border-radius:50%;color:var(--dsw-alias-label-tertiary);font-size:10px;font-weight:600;line-height:1;cursor:help}
.mnc-dep_ruleHint:hover{color:var(--dsw-alias-label-primary);border-color:var(--dsw-alias-border-l3)}
.mnc-dep_ruleAbbr{flex:0 0 auto;margin-left:auto;color:var(--dsw-alias-label-secondary);font-size:10px}
.mnc-dep_ruleTip{position:absolute;z-index:5;box-sizing:border-box;width:280px;max-width:calc(100vw - 24px);padding:8px 10px;border-radius:var(--dsw-radius-sm,6px);background:var(--dsw-alias-tooltip-bg);box-shadow:var(--dsw-shadow-lv2,0 4px 12px rgba(0,0,0,.16));color:var(--dsw-alias-tooltip-label);font-size:12px;font-weight:400;line-height:18px;text-align:left;white-space:normal;overflow-wrap:break-word;pointer-events:none;opacity:0;visibility:hidden;transition:opacity 120ms ease,visibility 120ms ease}
.mnc-dep_ruleHint:hover ~ .mnc-dep_ruleTip{opacity:1;visibility:visible}
.mnc-dep_ruleMenu[data-tip-placement="left"] .mnc-dep_ruleTip{right:calc(100% + 10px);top:50%;transform:translateY(-50%)}
.mnc-dep_ruleMenu[data-tip-placement="right"] .mnc-dep_ruleTip{left:calc(100% + 10px);top:50%;transform:translateY(-50%)}
.mnc-dep_ruleMenu[data-tip-placement="inside"] .mnc-dep_ruleTip{right:0;left:0;width:auto;top:50%;transform:translateY(-50%)}
.mnc-dep_ruleMenu[data-tip-align="top"]:not([data-tip-placement="inside"]) .mnc-dep_ruleTip{top:0;bottom:auto;transform:none}
.mnc-dep_ruleMenu[data-tip-align="bottom"]:not([data-tip-placement="inside"]) .mnc-dep_ruleTip{top:auto;bottom:0;transform:none}
@media (prefers-reduced-motion:reduce){.mnc-dep_ruleTip{transition:none}}
.mnc-dep_notice{display:inline-block;box-sizing:border-box;min-width:0;max-width:clamp(160px,36vw,320px);padding:0 4px;border:0;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}
.mnc-dep_notice[data-tone="error"]{color:var(--dsw-alias-state-error-primary)}
.mnc-dep_notice:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px;border-radius:4px}
.mnc-dep_detail{position:absolute;right:0;bottom:calc(100% + 6px);z-index:6;display:flex;flex-direction:column;align-items:flex-start;gap:8px;box-sizing:border-box;width:min(320px,80vw);padding:8px 10px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);font-size:12px;line-height:1.5;white-space:normal}
.mnc-dep_retry{box-sizing:border-box;height:28px;padding:0 12px;border:1px solid var(--dsw-alias-brand-primary);border-radius:6px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;cursor:pointer}
.mnc-dep_retry:hover:not(:disabled){background:var(--dsw-alias-bg-layer-1)}
.mnc-dep_retry:disabled{opacity:.55;cursor:not-allowed}
.mnc-dep_retry:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.mnc-dep_status{position:absolute;right:0;bottom:calc(100% + 6px);z-index:5;max-width:300px;padding:4px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);font-size:11px;line-height:16px;white-space:nowrap;pointer-events:none;animation:mnc-dep-status ${STATUS_VISIBLE_MS}ms ease forwards}
.mnc-dep_sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
@keyframes mnc-dep-status{0%{opacity:0;transform:translateY(2px)}6%{opacity:1;transform:none}86%{opacity:1;transform:none}100%{opacity:0}}
@media (prefers-reduced-motion:reduce){.mnc-dep_status{animation:none}}

.mnc-dep-settings{display:flex;flex-direction:column;gap:16px;box-sizing:border-box;max-width:760px;padding:4px 0 28px;color:var(--dsw-alias-label-primary)}
.mnc-dep-settings__title{margin:0 0 6px;font-size:18px;font-weight:650;line-height:1.35}
.mnc-dep-settings__desc{margin:0;color:var(--dsw-alias-label-secondary);font-size:13px;line-height:1.65}
.mnc-dep-settings__note{margin:6px 0 0;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.6}
.mnc-dep-field{display:flex;flex-direction:column;gap:8px;box-sizing:border-box;padding:14px;border:1px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1)}
.mnc-dep-field__label{font-size:14px;font-weight:600;line-height:1.4}
.mnc-dep-field__hint{margin:0;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.6}
.mnc-dep-field__hint[data-tone="error"]{color:var(--dsw-alias-state-error-primary)}
.mnc-dep-check{display:flex;align-items:center;gap:8px;font-size:14px;line-height:1.4;cursor:pointer}
.mnc-dep-check input{accent-color:var(--dsw-alias-brand-primary)}
.mnc-dep-select,.mnc-dep-input{box-sizing:border-box;width:100%;max-width:520px;height:34px;padding:0 10px;border:1px solid var(--dsw-alias-border-l2);border-radius:6px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px}
.mnc-dep-select:disabled,.mnc-dep-input:disabled{opacity:.55;cursor:not-allowed}
.mnc-dep-select:focus-visible,.mnc-dep-input:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.mnc-dep-ruleList{margin:0;padding-inline-start:18px;color:var(--dsw-alias-label-secondary);font-size:12px;line-height:1.65}
.mnc-dep-ruleList strong{color:var(--dsw-alias-label-primary);font-weight:600}
.mnc-dep-actions{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.mnc-dep-save{box-sizing:border-box;height:34px;padding:0 18px;border:1px solid var(--dsw-alias-brand-primary);border-radius:6px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;font-weight:600;cursor:pointer}
.mnc-dep-save:hover:not(:disabled){background:var(--dsw-alias-bg-layer-1)}
.mnc-dep-save:disabled{opacity:.55;cursor:not-allowed}
.mnc-dep-save:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.mnc-dep-feedback{margin:0;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary)}
.mnc-dep-feedback[data-tone="error"]{color:var(--dsw-alias-state-error-primary)}
.mnc-dep-feedback[data-tone="success"]{color:var(--dsw-alias-state-success-primary)}
`;

    function canonicalRuleSet(value) {
      if (typeof value !== 'string') return null;
      const key = value.trim().toLowerCase();
      if (RULE_IDS.includes(key)) return key;
      return Object.prototype.hasOwnProperty.call(RULE_ALIASES, key) ? RULE_ALIASES[key] : null;
    }

    /** Empty or whitespace-only input hides the whole enhancement control. */
    function isDraftPresent(draft) {
      return typeof draft === 'string' && draft.trim().length > 0;
    }

    function isMacPlatform() {
      try {
        return /Mac|iPhone|iPad|iPod/iu.test(`${navigator.platform ?? ''} ${navigator.userAgent ?? ''}`);
      } catch {
        return false;
      }
    }

    function isShortcutCombo(combo) {
      if (typeof combo !== 'string') return false;
      const parts = combo.split('+').map((part) => part.trim()).filter((part) => part.length > 0);
      if (parts.length < 2 || parts.length > 5) return false;
      const key = parts[parts.length - 1];
      if (!/^(?:[A-Za-z0-9]|F(?:[1-9]|1[0-2]))$/iu.test(key)) return false;
      const modifierAliases = new Map([
        ['ctrl', 'ctrl'], ['control', 'ctrl'],
        ['alt', 'alt'], ['option', 'alt'],
        ['shift', 'shift'],
        ['meta', 'meta'], ['cmd', 'meta'], ['command', 'meta'],
        ['mod', 'mod'],
      ]);
      const seen = new Set();
      for (const part of parts.slice(0, -1)) {
        const canonical = modifierAliases.get(part.toLowerCase());
        if (canonical === undefined || seen.has(canonical)) return false;
        seen.add(canonical);
      }
      return seen.size > 0;
    }

    function matchesShortcut(event, combo) {
      if (!isShortcutCombo(combo) || event === null || typeof event !== 'object') return false;
      const parts = combo.split('+').map((part) => part.trim()).filter((part) => part.length > 0);
      const tokens = parts.slice(0, -1).map((part) => part.toLowerCase());
      const key = parts[parts.length - 1];
      const mac = isMacPlatform();
      const hasMod = tokens.includes('mod');
      const expected = {
        ctrl: tokens.includes('ctrl') || tokens.includes('control') || (hasMod && !mac),
        meta: tokens.includes('meta') || tokens.includes('cmd') || tokens.includes('command') || (hasMod && mac),
        alt: tokens.includes('alt') || tokens.includes('option'),
        shift: tokens.includes('shift'),
      };
      if ((event.ctrlKey === true) !== expected.ctrl) return false;
      if ((event.metaKey === true) !== expected.meta) return false;
      if ((event.altKey === true) !== expected.alt) return false;
      if ((event.shiftKey === true) !== expected.shift) return false;
      const eventKey = typeof event.key === 'string' ? event.key : '';
      const eventCode = typeof event.code === 'string' ? event.code : '';
      if (/^[A-Za-z]$/u.test(key)) {
        return eventKey.toLowerCase() === key.toLowerCase() || eventCode === `Key${key.toUpperCase()}`;
      }
      if (/^[0-9]$/u.test(key)) return eventKey === key || eventCode === `Digit${key}`;
      if (/^F(?:[1-9]|1[0-2])$/iu.test(key)) {
        return eventKey.toUpperCase() === key.toUpperCase() || eventCode.toUpperCase() === key.toUpperCase();
      }
      return false;
    }

    function createPrefsStore() {
      let value = { ...DEFAULT_PREFS };
      const listeners = new Set();
      return {
        get() { return value; },
        subscribe(listener) {
          listeners.add(listener);
          return () => { listeners.delete(listener); };
        },
        set(next) {
          if (next === null || typeof next !== 'object') return value;
          const merged = { ...value };
          let changed = false;
          for (const key of PREF_KEYS) {
            if (next[key] === undefined) continue;
            let candidate = next[key];
            if (key === K.ruleSet) candidate = canonicalRuleSet(candidate) ?? merged[key];
            if ((key === K.useCustomModel || key === K.referenceContext || key === K.shortcutEnabled || key === K.ruleShortcutEnabled) && typeof candidate !== 'boolean') continue;
            if ((key === K.provider || key === K.model || key === K.shortcut || key === K.ruleShortcut) && typeof candidate !== 'string') continue;
            if (merged[key] !== candidate) {
              merged[key] = candidate;
              changed = true;
            }
          }
          if (!changed) return value;
          value = merged;
          for (const listener of [...listeners]) listener();
          return value;
        },
      };
    }

    function createTaskStore() {
      const tasks = new Map();
      const listeners = new Map();
      const snapshots = new Map();
      const controls = new Map();
      let activeSessionId;
      const ruleMenuOpeners = new Map();
      let activeRuleSessionId;

      const notify = (sessionId) => {
        snapshots.clear();
        const set = listeners.get(sessionId);
        if (set === undefined) return;
        for (const listener of [...set]) listener();
      };
      const subscribe = (sessionId, listener) => {
        let set = listeners.get(sessionId);
        if (set === undefined) {
          set = new Set();
          listeners.set(sessionId, set);
        }
        set.add(listener);
        return () => {
          set.delete(listener);
          if (set.size === 0) listeners.delete(sessionId);
        };
      };
      const ensure = (sessionId) => {
        let task = tasks.get(sessionId);
        if (task === undefined) {
          task = {
            phase: 'idle', failure: null, notice: null, status: null, restore: null,
            pending: null, contextAware: false, controller: null, origin: null, originRev: null,
          };
          tasks.set(sessionId, task);
        }
        return task;
      };
      const snapshot = (sessionId) => {
        if (snapshots.has(sessionId)) return snapshots.get(sessionId);
        const task = tasks.get(sessionId);
        const value = task === undefined ? null : Object.freeze({
          phase: task.phase, failure: task.failure, notice: task.notice, status: task.status,
          restore: task.restore, pending: task.pending, contextAware: task.contextAware,
          controller: task.controller, origin: task.origin, originRev: task.originRev,
        });
        snapshots.set(sessionId, value);
        return value;
      };
      const patch = (sessionId, changes) => {
        const task = ensure(sessionId);
        Object.assign(task, changes);
        notify(sessionId);
      };
      const attach = (sessionId, trigger) => {
        controls.set(sessionId, trigger);
        activeSessionId = sessionId;
        return () => {
          if (controls.get(sessionId) === trigger) {
            controls.delete(sessionId);
            if (activeSessionId === sessionId) {
              const remaining = [...controls.keys()];
              activeSessionId = remaining.length > 0 ? remaining[remaining.length - 1] : undefined;
            }
          }
        };
      };
      const activeTrigger = () => (activeSessionId === undefined ? undefined : controls.get(activeSessionId));
      const attachRuleMenu = (sessionId, opener) => {
        ruleMenuOpeners.set(sessionId, opener);
        activeRuleSessionId = sessionId;
        return () => {
          if (ruleMenuOpeners.get(sessionId) === opener) {
            ruleMenuOpeners.delete(sessionId);
            if (activeRuleSessionId === sessionId) {
              const remaining = [...ruleMenuOpeners.keys()];
              activeRuleSessionId = remaining.length > 0 ? remaining[remaining.length - 1] : undefined;
            }
          }
        };
      };
      const activeRuleMenu = () => (activeRuleSessionId === undefined ? undefined : ruleMenuOpeners.get(activeRuleSessionId));
      return { ensure, snapshot, subscribe, patch, attach, activeTrigger, attachRuleMenu, activeRuleMenu };
    }

    const prefsStore = createPrefsStore();
    const taskStore = createTaskStore();

    async function refreshPrefs() {
      try {
        const response = await fetch(`${API_BASE}/settings?scope=composer`, {
          credentials: 'same-origin',
          cache: 'no-store',
        });
        if (!response.ok) return null;
        const body = await response.json();
        if (body?.ok !== true) return null;
        prefsStore.set(body.values);
        return prefsStore.get();
      } catch {
        return null;
      }
    }

    function installStyles() {
      const tag = document.createElement('style');
      tag.dataset.mncDshEnhancedPrompt = '1';
      tag.textContent = CSS;
      document.head.append(tag);
      return () => tag.remove();
    }

    const REFERENCE_PLACEHOLDER_RE = /[\uE100-\uE11D\uFFFC]/gu;

    function shortenAttachmentLabel(label) {
      const bare = String(label ?? '').trim().replace(/^@/u, '');
      const url = /^https?:\/\/([^/\s]+)/iu.exec(bare);
      if (url !== null) return url[1].slice(0, 120);
      const leaf = bare.split(/[\\/]/u).filter(Boolean).pop();
      return String(leaf || bare).slice(0, 120);
    }

    function chipEntries(before, occurrences) {
      return (Array.isArray(occurrences) ? occurrences.slice() : [])
        .filter((o) => o !== null && typeof o === 'object' && Number.isFinite(o.offset) && Number.isFinite(o.length))
        .sort((a, b) => a.offset - b.offset)
        .map((o, index) => {
          const label = typeof o.clipboardText === 'string' && o.clipboardText.length > 0
            ? o.clipboardText
            : before.slice(o.offset, o.offset + o.length);
          return { offset: o.offset, length: label.length, label, number: index + 1 };
        });
    }

    /** The user's typed text only: chip labels stay in the editor during an undo. */
    function stripChipLabels(before, occurrences) {
      let text = before;
      const entries = chipEntries(before, occurrences);
      for (let index = entries.length - 1; index >= 0; index -= 1) {
        const entry = entries[index];
        if (entry.offset < 0 || entry.offset + entry.length > before.length) continue;
        text = text.slice(0, entry.offset) + text.slice(entry.offset + entry.length);
      }
      return text;
    }

    /** Restorable typed text: references and a claimed command prefix are editor structure. */
    function textWithoutShell(before, occurrences, commandToken) {
      let text = stripChipLabels(before, occurrences);
      const commandSpelling = typeof commandToken === 'string'
        ? commandToken.replace(/[\s\u3000]+$/u, '')
        : '';
      if (commandSpelling !== '' && text.startsWith(commandSpelling)) {
        text = text.slice(commandSpelling.length).replace(/^[\s\u3000]+/u, '');
      }
      return text;
    }

    /** Convert composer chips into data markers for the model; chip structure stays in the editor. */
    function draftForModel(before, occurrences, commandToken) {
      let text = before;
      let removedPrefixChars = 0;
      const commandSpelling = typeof commandToken === 'string'
        ? commandToken.replace(/[\s\u3000]+$/u, '')
        : '';
      if (commandSpelling !== '' && text.startsWith(commandSpelling)) {
        const withoutCommand = text.slice(commandSpelling.length).replace(/^[\s\u3000]+/u, '');
        removedPrefixChars = before.length - withoutCommand.length;
        text = withoutCommand;
      }
      const entries = chipEntries(before, occurrences);
      for (let index = entries.length - 1; index >= 0; index -= 1) {
        const entry = entries[index];
        const start = entry.offset - removedPrefixChars;
        if (start < 0 || start + entry.length > text.length) continue;
        const marker = `[附件${entry.number}: ${shortenAttachmentLabel(entry.label)}]`;
        text = text.slice(0, start) + marker + text.slice(start + entry.length);
      }
      return text;
    }

    /** Plan text runs in detect coordinates while keeping chips and a claimed command intact. */
    function planDraftReplacement(before, occurrences, commandToken) {
      const chips = (Array.isArray(occurrences) ? occurrences.slice() : [])
        .filter((o) => o !== null && typeof o === 'object' && Number.isFinite(o.offset) && Number.isFinite(o.length))
        .sort((a, b) => a.offset - b.offset);
      const commandSpelling = typeof commandToken === 'string'
        ? commandToken.replace(/[\s\u3000]+$/u, '')
        : '';
      const commandSeparator = commandSpelling !== '' && typeof commandToken === 'string'
        ? commandToken.length - commandSpelling.length
        : 0;
      let shift = 0;
      const chipSpans = [];
      if (commandSpelling !== '' && before.startsWith(commandSpelling)) {
        chipSpans.push({ start: 0, end: 1 + commandSeparator });
        shift += Math.max(0, commandSpelling.length - 1);
      }
      for (const chip of chips) {
        const labelLength = typeof chip.clipboardText === 'string' ? chip.clipboardText.length : chip.length;
        const start = Math.max(0, chip.offset - shift);
        chipSpans.push({ start, end: start + 1 });
        shift += Math.max(0, labelLength - 1);
      }
      const detectEnd = Math.max(0, before.length - shift);
      const segments = [];
      let cursor = 0;
      for (const span of chipSpans) {
        if (span.start > cursor) segments.push({ start: cursor, end: span.start });
        cursor = Math.max(cursor, span.end);
      }
      if (cursor < detectEnd) segments.push({ start: cursor, end: detectEnd });
      if (segments.length === 0 && detectEnd > 0) segments.push({ start: detectEnd, end: detectEnd });
      return { segments, detectEnd, chipCount: chipSpans.length };
    }

    function sanitizeForInsert(text) {
      return String(text ?? '').replace(REFERENCE_PLACEHOLDER_RE, '').trim();
    }

    function translateHostError(t, body) {
      const code = typeof body?.code === 'string' ? body.code : '';
      switch (code) {
        case 'DRAFT_EMPTY': return t('error.empty');
        case 'DRAFT_INVALID': return t('error.nonText');
        case 'DRAFT_TOO_LONG': return t('error.tooLong', { limit: body?.limit ?? '—' });
        case 'NO_MODEL': return t('error.noModel');
        case 'TIMEOUT': return t('error.timeout');
        case 'AUTH':
        case 'UNAUTHORIZED':
        case 'MISSING_CREDENTIAL': return t('error.credentials');
        case 'RATE_LIMIT':
        case 'RATE_LIMITED': return t('error.rateLimit');
        case 'CONTEXT_WINDOW_EXCEEDED': return t('error.contextWindow');
        case 'NO_ADAPTER':
        case 'MODEL_NOT_FOUND': return t('error.modelUnavailable');
        case 'QUOTA':
        case 'INSUFFICIENT_QUOTA': return t('error.quota');
        case 'NETWORK': return t('error.network');
        case 'UNAVAILABLE': return t('error.unavailable');
        case 'EMPTY':
        case 'EMPTY_REASONING':
        case 'OUTPUT_TRUNCATED': return t('error.emptyOutput');
        default: return typeof body?.message === 'string' && body.message.length > 0 ? body.message : t('state.failed');
      }
    }

    function statusForResult(t, body) {
      const rule = canonicalRuleSet(body?.ruleSet) ?? 'balanced';
      if (typeof body?.guard === 'string' && body.guard.startsWith('retry-')) {
        return t('state.status.retried', { rule: t(RULE_LABEL_KEYS[rule]) });
      }
      return t(STATUS_KEYS[rule] ?? STATUS_KEYS.balanced);
    }

    function usePrefs() {
      const [value, setValue] = useState(prefsStore.get());
      useEffect(() => prefsStore.subscribe(() => setValue(prefsStore.get())), []);
      return value;
    }

    function WhaleTailIcon({ busy = false } = {}) {
      const svgProps = {
        className: 'mnc-dep_tail',
        viewBox: WHALE_VIEWBOX,
        preserveAspectRatio: 'xMidYMid meet',
        'aria-hidden': 'true',
        focusable: 'false',
      };
      const tail = (path) => h('svg', svgProps, h('path', { d: path }));
      if (!busy) return tail(WHALE_TAIL_PATH);
      return h('span', { className: 'mnc-dep_busyTail', 'aria-hidden': 'true' },
        tail(WHALE_TAIL_PATH),
        h('span', { className: 'mnc-dep_busyFill' }, tail(WHALE_SILHOUETTE_PATH)));
    }

    function Icon({ children }) {
      return h('svg', {
        className: 'mnc-dep_icon', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
        strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true',
      }, children);
    }

    function UndoIcon() {
      return h(Icon, null,
        h('path', { d: 'M9 14 4 9l5-5' }),
        h('path', { d: 'M4 9h10.5a5.5 5.5 0 0 1 0 11H8' }));
    }

    function RetryIcon() {
      return h(Icon, null,
        h('path', { d: 'M20 12a8 8 0 1 1-2.6-5.9' }),
        h('path', { d: 'M20 4.4V9h-4.6' }));
    }

    function EnhanceControl(props) {
      const { sessionId, useInput, inputActions, t } = props;
      const draft = useInput((state) => state.draft) ?? '';
      const draftRev = useInput((state) => state.draftRev);
      const phase = useInput((state) => state.phase);
      const occurrences = useInput((state) => state.occurrences);
      const claimToken = useInput((state) => state.claim?.token);
      const prefs = usePrefs();
      const [, setTaskVersion] = useState(0);
      const [detailOpen, setDetailOpen] = useState(false);
      const [willUseContext, setWillUseContext] = useState(false);
      const [ruleMenu, setRuleMenu] = useState(null);
      const [ruleActiveIndex, setRuleActiveIndex] = useState(0);
      const badgeRef = useRef(null);
      const ruleMenuRef = useRef(null);

      useEffect(() => taskStore.subscribe(sessionId, () => setTaskVersion((value) => value + 1)), [sessionId]);

      const task = taskStore.snapshot(sessionId);
      const busy = task?.phase === 'running';
      const failure = task?.failure ?? null;
      const notice = task?.notice ?? null;
      const status = task?.status ?? null;
      const restore = task?.restore ?? null;
      const canUndo = restore !== null && restore.pending !== true && restore.produced === draft;
      const editable = phase === 'plain' || phase === 'claimed';
      const currentRule = canonicalRuleSet(prefs[K.ruleSet]) ?? 'balanced';
      const ruleLabel = t(RULE_LABEL_KEYS[currentRule]);
      const ruleAbbr = t(RULE_ABBR_KEYS[currentRule]);
      const ruleItems = RULE_IDS.map((id) => ({
        value: id,
        label: t(RULE_LABEL_KEYS[id]),
        hint: t(RULE_HINT_KEYS[id]),
        abbr: t(RULE_ABBR_KEYS[id]),
      }));

      const latest = useRef({});
      latest.current = { sessionId, draft, draftRev, phase, occurrences, claimToken, inputActions, t };

      const replaceDraft = (text, before, rev) => {
        const cur = latest.current;
        const actions = cur.inputActions;
        if (actions === undefined || typeof actions.insertText !== 'function') return false;
        const clean = sanitizeForInsert(text);
        const plan = planDraftReplacement(before, cur.occurrences, cur.claimToken);
        if (plan.segments.length === 0) return false;
        const writeWhole = () => {
          if (plan.segments.length !== 1 || (Array.isArray(cur.occurrences) && cur.occurrences.length > 0)) return false;
          if (cur.claimToken !== undefined && cur.claimToken !== null) return false;
          if (typeof actions.setDraft !== 'function') return false;
          actions.setDraft(clean);
          return true;
        };
        for (let index = plan.segments.length - 1; index >= 0; index -= 1) {
          const segment = plan.segments[index];
          let liveRev = rev;
          if (typeof actions.captureInsertion === 'function') {
            const insertion = actions.captureInsertion();
            if (insertion !== null && insertion !== undefined && Number.isFinite(insertion.draftRev)) liveRev = insertion.draftRev;
          }
          const payload = index === plan.segments.length - 1 ? clean : '';
          const accepted = actions.insertText(payload, { start: segment.start, end: segment.end, draftRev: liveRev });
          if (accepted !== true) return writeWhole();
        }
        return true;
      };

      const mountedRef = useRef(false);
      const applyResultRef = useRef(null);
      useEffect(() => {
        mountedRef.current = true;
        return () => { mountedRef.current = false; };
      }, []);
      applyResultRef.current = (text, before) => {
        if (!mountedRef.current) return 'parked';
        const cur = latest.current;
        if (cur.draft !== before) return 'stale';
        if (cur.phase !== 'plain' && cur.phase !== 'claimed') return 'parked';
        return replaceDraft(text, before, cur.draftRev) ? 'applied' : 'refused';
      };

      const undo = () => {
        const cur = latest.current;
        const currentTask = taskStore.ensure(cur.sessionId);
        const currentRestore = currentTask.restore;
        if (currentRestore === null || currentRestore.pending === true) return;
        if (cur.draft !== currentRestore.produced) {
          taskStore.patch(cur.sessionId, { restore: null });
          return;
        }
        if (replaceDraft(currentRestore.text, cur.draft, cur.draftRev)) {
          taskStore.patch(cur.sessionId, {
            phase: 'idle', restore: null, failure: null, notice: null, status: null, controller: null, pending: null,
          });
        }
      };

      const run = () => {
        const cur = latest.current;
        const currentTask = taskStore.ensure(cur.sessionId);
        if (currentTask.phase === 'running' && currentTask.controller !== null) {
          currentTask.controller.abort();
          return true;
        }
        if (cur.phase !== 'plain' && cur.phase !== 'claimed') return false;
        const before = typeof cur.draft === 'string' ? cur.draft : '';
        if (!isDraftPresent(before)) return false;
        const occurrencesAtStart = cur.occurrences;
        const claimAtStart = cur.claimToken;
        const restoreText = textWithoutShell(before, occurrencesAtStart, claimAtStart);
        const tLocal = cur.t;
        const sessionKey = cur.sessionId;
        const controller = new AbortController();
        taskStore.patch(sessionKey, {
          phase: 'running', failure: null, notice: null, status: null, restore: null, pending: null,
          controller, origin: before, originRev: cur.draftRev,
        });
        const requestDraft = draftForModel(before, occurrencesAtStart, claimAtStart);

        (async () => {
          try {
            const response = await fetch(API_BASE, {
              method: 'POST',
              credentials: 'same-origin',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ draft: requestDraft, sessionId: sessionKey }),
              signal: controller.signal,
            });
            let body = null;
            try { body = await response.json(); } catch {}
            if (!response.ok) throw new Error(tLocal('state.transport', { status: response.status }));
            if (body === null || body?.ok !== true) {
              throw new Error(body === null ? tLocal('state.failed') : translateHostError(tLocal, body));
            }
            if (taskStore.ensure(sessionKey).controller !== controller) return;

            if (body.kind === 'unchanged') {
              const message = body.guard === 'question-dropped' ? tLocal('state.question') : tLocal('state.unchanged');
              taskStore.patch(sessionKey, {
                phase: 'idle', controller: null, notice: message, status: null, restore: null, pending: null,
                contextAware: body.mode === 'context',
              });
              return;
            }

            const text = typeof body.text === 'string' ? body.text : '';
            if (text.trim().length === 0) throw new Error(tLocal('state.failed'));
            const statusMessage = statusForResult(tLocal, body);
            const applier = applyResultRef.current;
            const applied = typeof applier === 'function' ? applier(text, before) : 'parked';
            if (applied === 'applied') {
              taskStore.patch(sessionKey, {
                phase: 'done', controller: null,
                restore: { text: restoreText, origin: before, produced: null, pending: true }, pending: null,
                failure: null, notice: null, contextAware: body.mode === 'context', status: statusMessage,
              });
            } else if (applied === 'parked') {
              taskStore.patch(sessionKey, {
                phase: 'idle', controller: null,
                pending: { before, text, restoreText, status: statusMessage, contextAware: body.mode === 'context' },
              });
            } else if (applied === 'stale') {
              taskStore.patch(sessionKey, {
                phase: 'idle', controller: null, failure: null, notice: tLocal('state.stale'), restore: null, pending: null,
              });
            } else {
              taskStore.patch(sessionKey, {
                phase: 'failed', controller: null, failure: tLocal('state.refused'), notice: null, restore: null, pending: null,
              });
            }
          } catch (error) {
            const latestTask = taskStore.ensure(sessionKey);
            if (latestTask.controller !== controller) return;
            if (controller.signal.aborted) {
              taskStore.patch(sessionKey, {
                phase: 'idle', controller: null, failure: null, notice: tLocal('state.cancelled'), restore: null, pending: null,
              });
              return;
            }
            const message = error instanceof Error && error.name !== 'TypeError' && error.message ? error.message : tLocal('state.failed');
            taskStore.patch(sessionKey, {
              phase: 'failed', controller: null, failure: message, notice: null, restore: null, pending: null,
            });
          }
        })();
        return true;
      };

      const placeRuleMenu = () => {
        const anchor = badgeRef.current;
        const rect = typeof anchor?.getBoundingClientRect === 'function' ? anchor.getBoundingClientRect() : null;
        const viewportWidth = typeof window !== 'undefined' && Number.isFinite(window.innerWidth) ? window.innerWidth : 1024;
        const viewportHeight = typeof window !== 'undefined' && Number.isFinite(window.innerHeight) ? window.innerHeight : 768;
        const menuWidth = 240;
        const menuHeight = (ruleItems.length + 1) * 32 + 20;
        let top = Math.max(8, viewportHeight - menuHeight - 96);
        let left = Math.max(8, viewportWidth - menuWidth - 24);
        if (rect !== null && Number.isFinite(rect.top)) {
          left = Math.min(Math.max(8, rect.right - menuWidth), Math.max(8, viewportWidth - menuWidth - 8));
          const below = rect.bottom + 8;
          top = below + menuHeight <= viewportHeight - 8
            ? below
            : Math.max(8, rect.top - menuHeight - 8);
        }
        const tipWidth = 280;
        const tipGap = 10;
        const tipPlacement = left - tipWidth - tipGap >= 8
          ? 'left'
          : viewportWidth - (left + menuWidth) - tipGap >= tipWidth + 8
            ? 'right'
            : 'inside';
        const tipAlign = top < 112
          ? 'top'
          : top + menuHeight > viewportHeight - 112
            ? 'bottom'
            : 'center';
        return { top, left, tipPlacement, tipAlign };
      };

      const closeRuleMenu = (restoreFocus) => {
        setRuleMenu(null);
        setRuleActiveIndex(0);
        if (restoreFocus === true) {
          const node = badgeRef.current;
          if (node !== null && typeof node.focus === 'function') node.focus();
        }
      };

      const openRuleMenu = () => {
        const cur = latest.current;
        const currentTask = taskStore.ensure(cur.sessionId);
        if (currentTask.phase === 'running') return false;
        if (cur.phase !== 'plain' && cur.phase !== 'claimed') return false;
        if (!isDraftPresent(cur.draft)) return false;
        const selected = canonicalRuleSet(prefsStore.get()[K.ruleSet]) ?? 'balanced';
        const index = RULE_IDS.indexOf(selected);
        setRuleActiveIndex(index >= 0 ? index : 0);
        setRuleMenu(placeRuleMenu());
        return true;
      };

      const toggleRuleMenu = () => {
        if (ruleMenu === null) return openRuleMenu();
        closeRuleMenu(false);
        return true;
      };

      const selectRule = async (value) => {
        const previous = canonicalRuleSet(prefsStore.get()[K.ruleSet]) ?? 'balanced';
        closeRuleMenu(true);
        if (value === previous) return;
        try {
          const response = await fetch(`${API_BASE}/settings`, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ [K.ruleSet]: value }),
          });
          let body = null;
          try { body = await response.json(); } catch {}
          if (!response.ok) throw new Error(t('rules.saveFailed'));
          if (body === null || body?.ok !== true) throw new Error(body?.message || t('rules.saveFailed'));
          prefsStore.set(body.values);
          const label = t(RULE_LABEL_KEYS[value] ?? RULE_LABEL_KEYS.balanced);
          taskStore.patch(sessionId, { failure: null, notice: null, status: t('rules.switched', { name: label }) });
        } catch (error) {
          const message = error instanceof Error && error.name !== 'TypeError' && error.message ? error.message : t('rules.saveFailed');
          taskStore.patch(sessionId, { status: null, notice: t('rules.saveFailedWith', { reason: message }) });
        }
      };

      const onRuleMenuKeyDown = (event) => {
        const count = ruleItems.length;
        if (event.key === 'Escape') {
          event.preventDefault();
          closeRuleMenu(true);
          return;
        }
        if (count === 0) return;
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault();
          const step = event.key === 'ArrowDown' ? 1 : -1;
          setRuleActiveIndex((index) => (index + step + count) % count);
          return;
        }
        if (event.key === 'Home' || event.key === 'End') {
          event.preventDefault();
          setRuleActiveIndex(event.key === 'Home' ? 0 : count - 1);
          return;
        }
        if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
          event.preventDefault();
          const item = ruleItems[ruleActiveIndex];
          if (item !== undefined) selectRule(item.value);
        }
      };

      const ruleMenuNode = () => {
        if (ruleMenu === null) return null;
        const menu = h('div', {
          className: 'mnc-dep_ruleMenu',
          role: 'menu',
          'aria-label': t('rules.menu'),
          'aria-activedescendant': `mnc-dep-rule-${ruleActiveIndex}`,
          ref: ruleMenuRef,
          tabIndex: -1,
          style: { top: `${ruleMenu.top}px`, left: `${ruleMenu.left}px` },
          onKeyDown: onRuleMenuKeyDown,
          'data-tip-placement': ruleMenu.tipPlacement,
          'data-tip-align': ruleMenu.tipAlign,
        }, h('div', { className: 'mnc-dep_ruleGroupLabel', 'aria-hidden': 'true' }, t('rules.group')),
        ruleItems.map((item, index) => h('button', {
          key: item.value,
          id: `mnc-dep-rule-${index}`,
          type: 'button',
          role: 'menuitemradio',
          className: 'mnc-dep_ruleItem',
          'aria-checked': item.value === currentRule,
          'aria-describedby': `mnc-dep-rule-tip-${index}`,
          'data-active': index === ruleActiveIndex ? 'true' : 'false',
          tabIndex: -1,
          onMouseDown: (event) => event.preventDefault(),
          onMouseEnter: () => setRuleActiveIndex(index),
          onClick: () => selectRule(item.value),
        },
          h('span', { className: 'mnc-dep_ruleMark', 'aria-hidden': 'true' }, item.value === currentRule ? '●' : ''),
          h('span', { className: 'mnc-dep_ruleLabel' }, item.label),
          h('span', {
            className: 'mnc-dep_ruleHint',
            'aria-hidden': 'true',
            onClick: (event) => {
              event.preventDefault();
              event.stopPropagation();
            },
          }, '?'),
          h('span', { className: 'mnc-dep_ruleAbbr', 'aria-hidden': 'true' }, item.abbr),
          h('span', { id: `mnc-dep-rule-tip-${index}`, role: 'tooltip', className: 'mnc-dep_ruleTip' }, item.hint))));
        if (createPortal !== null && typeof document !== 'undefined' && document.body !== undefined && document.body !== null) {
          try { return createPortal(menu, document.body); } catch {}
        }
        return menu;
      };

      // Apply a result parked while this session's composer was unmounted.
      // The attempt ref keeps React StrictMode's double effect setup from
      // applying the same result twice.
      const pendingAttemptRef = useRef(null);
      useEffect(() => {
        const pending = taskStore.snapshot(sessionId)?.pending;
        if (pending === null || pending === undefined) {
          pendingAttemptRef.current = null;
          return;
        }
        if (pendingAttemptRef.current === pending) return;
        const cur = latest.current;
        if (cur.draft !== pending.before) {
          pendingAttemptRef.current = pending;
          taskStore.patch(sessionId, { phase: 'idle', pending: null, failure: null, notice: t('state.stale'), restore: null });
          return;
        }
        if (cur.phase !== 'plain' && cur.phase !== 'claimed') return;
        const applier = applyResultRef.current;
        if (typeof applier !== 'function') return;
        pendingAttemptRef.current = pending;
        const applied = applier(pending.text, pending.before);
        if (applied === 'applied') {
          taskStore.patch(sessionId, {
            phase: 'done', pending: null, controller: null,
            restore: { text: pending.restoreText ?? '', origin: pending.before, produced: null, pending: true },
            failure: null, notice: null,
            status: pending.status ?? null, contextAware: pending.contextAware === true,
          });
        } else if (applied === 'stale') {
          taskStore.patch(sessionId, { phase: 'idle', pending: null, failure: null, notice: t('state.stale'), restore: null });
        } else if (applied === 'refused') {
          taskStore.patch(sessionId, { phase: 'failed', pending: null, failure: t('state.refused'), notice: null, restore: null });
        }
      }, [sessionId, draft, draftRev, phase, task?.pending]);

      // Adopt the draft the composer actually produced after a swap. The model text
      // alone is not the undo target: references, links and a claimed command remain
      // in the editor as structure. Once adopted, any later edit retires the offer.
      useEffect(() => {
        const current = taskStore.snapshot(sessionId)?.restore;
        if (current === null || current === undefined) return;
        if (current.pending === true) {
          if (draft === current.origin) return;
          taskStore.patch(sessionId, { restore: { ...current, produced: draft, pending: false } });
          return;
        }
        if (current.produced !== draft) taskStore.patch(sessionId, { restore: null });
      }, [sessionId, draft, task?.restore]);

      const runRef = useRef(null);
      runRef.current = run;
      useEffect(() => taskStore.attach(sessionId, () => {
        const fn = runRef.current;
        return typeof fn === 'function' ? fn() === true : false;
      }), [sessionId]);

      const openRuleMenuRef = useRef(null);
      openRuleMenuRef.current = openRuleMenu;
      useEffect(() => taskStore.attachRuleMenu(sessionId, () => {
        const fn = openRuleMenuRef.current;
        return typeof fn === 'function' ? fn() === true : false;
      }), [sessionId]);

      useEffect(() => {
        if (ruleMenu === null) return undefined;
        const node = ruleMenuRef.current;
        if (node !== null && typeof node.focus === 'function') node.focus();
        return undefined;
      }, [ruleMenu]);

      useEffect(() => {
        if (ruleMenu === null || typeof document === 'undefined' || typeof document.addEventListener !== 'function') return undefined;
        const onPointerDown = (event) => {
          const target = event.target;
          const insideMenu = ruleMenuRef.current !== null && typeof ruleMenuRef.current.contains === 'function' && ruleMenuRef.current.contains(target);
          const insideBadge = badgeRef.current !== null && typeof badgeRef.current.contains === 'function' && badgeRef.current.contains(target);
          if (!insideMenu && !insideBadge) closeRuleMenu(false);
        };
        document.addEventListener('pointerdown', onPointerDown, true);
        return () => document.removeEventListener('pointerdown', onPointerDown, true);
      }, [ruleMenu]);

      useEffect(() => {
        if (ruleMenu !== null && (busy || !editable)) {
          setRuleMenu(null);
          setRuleActiveIndex(0);
        }
      }, [ruleMenu, busy, editable]);

      useEffect(() => { refreshPrefs(); }, [sessionId]);

      const referenceOn = prefs[K.referenceContext] !== false;
      useEffect(() => {
        let alive = true;
        if (!referenceOn || typeof sessionId !== 'string' || sessionId.length === 0) {
          setWillUseContext(false);
          return undefined;
        }
        (async () => {
          try {
            const response = await fetch(`${API_BASE}/context-status?sessionId=${encodeURIComponent(sessionId)}`, {
              credentials: 'same-origin', cache: 'no-store',
            });
            if (!response.ok) {
              if (alive) setWillUseContext(false);
              return;
            }
            const body = await response.json();
            if (alive) setWillUseContext(body?.ok === true && body?.hasContext === true);
          } catch {
            if (alive) setWillUseContext(false);
          }
        })();
        return () => { alive = false; };
      }, [sessionId, referenceOn, task?.phase]);

      useEffect(() => { setDetailOpen(false); }, [failure, busy]);

      useEffect(() => {
        if (!status || busy) return undefined;
        const timer = setTimeout(() => taskStore.patch(sessionId, { status: null }), STATUS_VISIBLE_MS);
        return () => clearTimeout(timer);
      }, [sessionId, status, busy]);

      const hasDraft = isDraftPresent(draft);
      useEffect(() => {
        if (hasDraft) return;
        const snapshot = taskStore.snapshot(sessionId);
        if (snapshot === null) return;
        const changes = {};
        if (snapshot.failure !== null) changes.failure = null;
        if (snapshot.notice !== null) changes.notice = null;
        if (snapshot.status !== null) changes.status = null;
        if (snapshot.restore !== null) changes.restore = null;
        if (snapshot.pending !== null) changes.pending = null;
        if (snapshot.contextAware === true) changes.contextAware = false;
        if (ruleMenu !== null) {
          setRuleMenu(null);
          setRuleActiveIndex(0);
        }
        if (Object.keys(changes).length > 0) taskStore.patch(sessionId, changes);
      }, [sessionId, hasDraft, task?.failure, task?.notice, task?.status, task?.restore, task?.pending, task?.contextAware, ruleMenu]);

      if (!hasDraft) return null;

      const mode = busy ? 'busy' : canUndo ? 'undo' : failure !== null ? 'error' : 'idle';
      const contextAware = task?.contextAware === true;
      const baseTitle = busy
        ? t('label.busy')
        : canUndo
          ? t('label.undo')
          : failure !== null
            ? t('state.failedWith', { reason: failure })
            : notice !== null
              ? notice
              : t('label.idle', { rule: ruleLabel });
      const showContextMark = willUseContext && !busy && !canUndo;
      const lastRunTitle = contextAware && !busy ? t('label.contextAware', { base: baseTitle }) : baseTitle;
      const title = showContextMark ? t('label.contextAwareNext', { base: lastRunTitle }) : lastRunTitle;
      const detailId = `mnc-dep-detail-${String(sessionId ?? 'session').replace(/[^A-Za-z0-9_-]/gu, '_')}`;
      const liveMessage = failure !== null
        ? t('state.failedWith', { reason: failure })
        : notice !== null
          ? notice
          : busy
            ? t('label.busy')
            : status !== null ? status : title;

      return h('div', {
        className: 'mnc-dep_root',
        'data-mnc-dsh-enhanced-prompt': '1',
        'data-context': showContextMark ? 'true' : 'false',
        'data-notice': failure !== null || notice !== null ? 'true' : 'false',
      },
        h('button', {
          type: 'button',
          className: 'mnc-dep_button',
          title,
          'aria-label': title,
          'aria-busy': busy,
          disabled: !editable && !busy,
          'data-busy': busy ? 'true' : 'false',
          'data-state': mode,
          onMouseDown: (event) => event.preventDefault(),
          onClick: () => {
            if (busy) run();
            else if (canUndo) undo();
            else run();
          },
          onContextMenu: (event) => {
            event.preventDefault();
            event.stopPropagation();
            openRuleMenu();
          },
        },
          busy
            ? h(WhaleTailIcon, { busy: true })
            : canUndo
              ? h(UndoIcon)
              : failure !== null ? h(RetryIcon) : h(WhaleTailIcon)),
        h('button', {
          type: 'button',
          ref: badgeRef,
          className: 'mnc-dep_badge',
          title: t('rules.current', { name: ruleLabel }),
          'aria-label': t('rules.current', { name: ruleLabel }),
          'aria-haspopup': 'menu',
          'aria-expanded': ruleMenu !== null,
          onMouseDown: (event) => event.preventDefault(),
          onClick: (event) => {
            event.preventDefault();
            event.stopPropagation();
            toggleRuleMenu();
          },
        }, ruleAbbr),
        ruleMenu !== null ? ruleMenuNode() : null,
        busy
          ? h('span', { className: 'mnc-dep_notice', 'data-tone': 'info', title: t('label.busy') }, t('state.busy'))
          : failure !== null
            ? h('button', {
                type: 'button',
                className: 'mnc-dep_notice',
                'data-tone': 'error',
                title: failure,
                'aria-label': failure,
                'aria-expanded': detailOpen,
                'aria-controls': detailId,
                onMouseDown: (event) => event.preventDefault(),
                onClick: (event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  setDetailOpen((open) => !open);
                },
              }, failure)
            : notice !== null
              ? h('span', { className: 'mnc-dep_notice', 'data-tone': 'info', title: notice }, notice)
              : null,
        failure !== null && detailOpen
          ? h('div', { className: 'mnc-dep_detail', role: 'note', id: detailId },
              h('span', null, failure),
              h('button', {
                type: 'button',
                className: 'mnc-dep_retry',
                disabled: !editable,
                onClick: (event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  setDetailOpen(false);
                  run();
                },
              }, t('state.retry')))
          : null,
        status !== null && !busy && failure === null ? h('span', { className: 'mnc-dep_status' }, status) : null,
        h('span', { className: 'mnc-dep_sr', role: 'status', 'aria-live': 'polite' }, liveMessage));
    }

    function SettingsSection({ t, getCatalog }) {
      const [form, setForm] = useState(null);
      const [feedback, setFeedback] = useState(null);
      const [saving, setSaving] = useState(false);
      const [catalog, setCatalog] = useState({ status: 'loading', options: [] });

      useEffect(() => {
        let active = true;
        (async () => {
          const values = await refreshPrefs();
          if (!active) return;
          if (values === null) {
            setFeedback({ tone: 'error', text: t('settings.loadFailed') });
            return;
          }
          setForm({ ...DEFAULT_PREFS, ...values });
        })();
        return () => { active = false; };
      }, []);

      useEffect(() => {
        let active = true;
        (async () => {
          try {
            const load = typeof getCatalog === 'function' ? getCatalog() : null;
            if (typeof load !== 'function') throw new Error('no catalog face');
            const response = await load();
            if (response?.ok !== true) throw new Error('catalog unavailable');
            const groups = Array.isArray(response.value?.groups) ? response.value.groups : [];
            const options = [];
            for (const group of groups) {
              for (const model of (group.models ?? [])) {
                const provider = String(group.id ?? '');
                const modelId = String(model.id ?? '');
                if (provider === '' || modelId === '') continue;
                options.push({
                  value: `${provider}\u0000${modelId}`,
                  label: `${group.name ?? group.label ?? provider} / ${model.name ?? modelId}`,
                });
              }
            }
            if (active) setCatalog({ status: 'ready', options });
          } catch {
            if (active) setCatalog({ status: 'error', options: [] });
          }
        })();
        return () => { active = false; };
      }, []);

      if (form === null) {
        return h('div', { className: 'mnc-dep-settings' },
          h('div', null,
            h('h2', { className: 'mnc-dep-settings__title' }, t('settings.title')),
            h('p', { className: 'mnc-dep-settings__desc' }, t('settings.description')),
            h('p', { className: 'mnc-dep-settings__note' }, t('settings.note'))),
          feedback === null
            ? h('p', { className: 'mnc-dep-feedback', role: 'status' }, t('settings.loading'))
            : h('p', { className: 'mnc-dep-feedback', 'data-tone': 'error', role: 'alert' }, feedback.text));
      }

      const selectedValue = form[K.provider] !== '' && form[K.model] !== '' ? `${form[K.provider]}\u0000${form[K.model]}` : '';
      const modelOptions = catalog.options.slice();
      if (selectedValue !== '' && !modelOptions.some((option) => option.value === selectedValue)) {
        modelOptions.unshift({ value: selectedValue, label: `${form[K.provider]} / ${form[K.model]}` });
      }
      const editField = (updater) => {
        setFeedback(null);
        setForm(updater);
      };
      const setField = (key, value) => editField((previous) => (previous === null ? previous : { ...previous, [key]: value }));

      const save = async () => {
        const shortcut = typeof form[K.shortcut] === 'string' ? form[K.shortcut].trim() : '';
        if (shortcut !== '' && !isShortcutCombo(shortcut)) {
          setFeedback({ tone: 'error', text: t('settings.shortcutInvalid') });
          return;
        }
        const ruleShortcut = typeof form[K.ruleShortcut] === 'string' ? form[K.ruleShortcut].trim() : '';
        if (ruleShortcut !== '' && !isShortcutCombo(ruleShortcut)) {
          setFeedback({ tone: 'error', text: t('settings.ruleShortcutInvalid') });
          return;
        }
        const payload = {};
        for (const key of PREF_KEYS) {
          payload[key] = key === K.shortcut ? shortcut : key === K.ruleShortcut ? ruleShortcut : form[key];
        }
        setSaving(true);
        setFeedback(null);
        try {
          const response = await fetch(`${API_BASE}/settings`, {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(payload),
          });
          let body = null;
          try { body = await response.json(); } catch {}
          if (!response.ok) throw new Error(t('settings.saveFailed'));
          if (body === null || body?.ok !== true) throw new Error(body?.message || t('settings.saveFailed'));
          prefsStore.set(body.values);
          setForm({ ...DEFAULT_PREFS, ...body.values });
          setFeedback({ tone: 'success', text: t('settings.saved') });
        } catch (error) {
          const message = error instanceof Error && error.name !== 'TypeError' && error.message ? error.message : t('settings.saveFailed');
          setFeedback({ tone: 'error', text: message });
        } finally {
          setSaving(false);
        }
      };

      const rulesSection = h('section', { className: 'mnc-dep-field' },
        h('label', { className: 'mnc-dep-field__label', htmlFor: 'mnc-dep-rule-set' }, t('settings.rules.title')),
        h('select', {
          id: 'mnc-dep-rule-set',
          className: 'mnc-dep-select',
          value: form[K.ruleSet],
          disabled: saving,
          onChange: (event) => setField(K.ruleSet, event.target.value),
        }, RULE_IDS.map((id) => h('option', { key: id, value: id }, t(RULE_LABEL_KEYS[id])))),
        h('p', { className: 'mnc-dep-field__hint' }, t('settings.rules.hint')),
        h('ul', { className: 'mnc-dep-ruleList' },
          RULE_IDS.map((id) => h('li', { key: id },
            h('strong', null, t(RULE_LABEL_KEYS[id])), ' — ', t(RULE_HINT_KEYS[id])))));

      return h('div', { className: 'mnc-dep-settings' },
        h('div', null,
          h('h2', { className: 'mnc-dep-settings__title' }, t('settings.title')),
          h('p', { className: 'mnc-dep-settings__desc' }, t('settings.description')),
          h('p', { className: 'mnc-dep-settings__note' }, t('settings.note'))),

        h('section', { className: 'mnc-dep-field' },
          h('label', { className: 'mnc-dep-check' },
            h('input', {
              type: 'checkbox',
              checked: form[K.useCustomModel] === true,
              disabled: saving,
              onChange: (event) => setField(K.useCustomModel, event.target.checked),
            }),
            h('span', { className: 'mnc-dep-field__label' }, t('settings.model.title'))),
          h('p', { className: 'mnc-dep-field__hint' }, t('settings.model.hint')),
          h('select', {
            className: 'mnc-dep-select',
            value: selectedValue,
            'aria-label': t('settings.model.selectLabel'),
            disabled: saving || form[K.useCustomModel] !== true || modelOptions.length === 0,
            onChange: (event) => {
              const raw = event.target.value;
              const separator = raw.indexOf('\u0000');
              editField((previous) => (previous === null ? previous : {
                ...previous,
                [K.provider]: separator < 0 ? '' : raw.slice(0, separator),
                [K.model]: separator < 0 ? '' : raw.slice(separator + 1),
              }));
            },
          },
            h('option', { value: '' }, t('settings.model.placeholder')),
            modelOptions.map((option) => h('option', { key: option.value, value: option.value }, option.label))),
          catalog.status === 'loading'
            ? h('p', { className: 'mnc-dep-field__hint', role: 'status' }, t('settings.model.loading'))
            : catalog.status === 'error'
              ? h('p', { className: 'mnc-dep-field__hint', 'data-tone': 'error', role: 'status' }, t('settings.model.loadError'))
              : modelOptions.length === 0
                ? h('p', { className: 'mnc-dep-field__hint', role: 'status' }, t('settings.model.empty'))
                : null),

        rulesSection,

        h('section', { className: 'mnc-dep-field' },
          h('label', { className: 'mnc-dep-check' },
            h('input', {
              type: 'checkbox',
              checked: form[K.referenceContext] !== false,
              disabled: saving,
              onChange: (event) => setField(K.referenceContext, event.target.checked),
            }),
            h('span', { className: 'mnc-dep-field__label' }, t('settings.context.title'))),
          h('p', { className: 'mnc-dep-field__hint' }, t('settings.context.hint'))),

        h('section', { className: 'mnc-dep-field' },
          h('label', { className: 'mnc-dep-check' },
            h('input', {
              type: 'checkbox',
              checked: form[K.shortcutEnabled] !== false,
              disabled: saving,
              onChange: (event) => setField(K.shortcutEnabled, event.target.checked),
            }),
            h('span', { className: 'mnc-dep-field__label' }, t('settings.shortcut.title'))),
          h('p', { className: 'mnc-dep-field__hint' }, t('settings.shortcut.masterHint')),
          h('label', { className: 'mnc-dep-field__hint', htmlFor: 'mnc-dep-shortcut-input' }, t('settings.shortcut.inputLabel')),
          h('input', {
            id: 'mnc-dep-shortcut-input',
            className: 'mnc-dep-input',
            type: 'text',
            value: typeof form[K.shortcut] === 'string' ? form[K.shortcut] : '',
            placeholder: t('settings.shortcut.placeholder'),
            maxLength: 64,
            spellCheck: false,
            autoComplete: 'off',
            disabled: saving,
            onChange: (event) => setField(K.shortcut, event.target.value),
          }),
          h('p', { className: 'mnc-dep-field__hint' }, t('settings.shortcut.hint'))),

        h('section', { className: 'mnc-dep-field' },
          h('label', { className: 'mnc-dep-check' },
            h('input', {
              type: 'checkbox',
              checked: form[K.ruleShortcutEnabled] !== false,
              disabled: saving,
              onChange: (event) => setField(K.ruleShortcutEnabled, event.target.checked),
            }),
            h('span', { className: 'mnc-dep-field__label' }, t('settings.ruleShortcut.title'))),
          h('label', { className: 'mnc-dep-field__hint', htmlFor: 'mnc-dep-rule-shortcut-input' }, t('settings.ruleShortcut.inputLabel')),
          h('input', {
            id: 'mnc-dep-rule-shortcut-input',
            className: 'mnc-dep-input',
            type: 'text',
            value: typeof form[K.ruleShortcut] === 'string' ? form[K.ruleShortcut] : '',
            placeholder: t('settings.ruleShortcut.placeholder'),
            maxLength: 64,
            spellCheck: false,
            autoComplete: 'off',
            disabled: saving,
            onChange: (event) => setField(K.ruleShortcut, event.target.value),
          }),
          h('p', { className: 'mnc-dep-field__hint' }, t('settings.ruleShortcut.hint'))),

        h('div', { className: 'mnc-dep-actions' },
          h('button', {
            type: 'button',
            className: 'mnc-dep-save',
            disabled: saving,
            onClick: save,
          }, saving ? t('settings.saving') : t('settings.save')),
          feedback !== null
            ? h('p', {
                className: 'mnc-dep-feedback',
                'data-tone': feedback.tone,
                role: feedback.tone === 'error' ? 'alert' : 'status',
              }, feedback.text)
            : null));
    }

    const DICTIONARIES = {
      zh: {
        'nav': '提示词增强（MNC）',
        'label.idle': '把草稿改写得更清楚（当前模式：{rule}）',
        'label.busy': '点击停止',
        'label.undo': '回退到增强前的提示词',
        'label.contextAware': '{base}（已参考本会话上下文）',
        'label.contextAwareNext': '{base}（下一次会参考本会话上下文）',
        'state.empty': '请先输入需要增强的提示词草稿。',
        'state.failed': '增强失败，草稿保持不变。',
        'state.failedWith': '增强失败：{reason}。点击可重试。',
        'state.busy': '点击停止',
        'state.retry': '重试',
        'state.cancelled': '已停止增强，草稿保持不变。',
        'state.stale': '增强已完成，但草稿在此期间被改动，结果未写入。',
        'state.refused': '输入框没有接受替换，草稿保持不变。',
        'state.transport': '增强接口不可用（HTTP {status}），请确认插件已启用。',
        'state.unchanged': '无需改动',
        'state.question': '模型只回复了反问，已保留原草稿。',
        'state.status.balanced': '已用「均衡」模式增强 · 可点击回退',
        'state.status.minimal': '已用「简洁」模式增强 · 可点击回退',
        'state.status.technical': '已用「技术」模式增强 · 可点击回退',
        'state.status.intentFirst': '已用「意图优先」模式增强 · 可点击回退',
        'state.status.retried': '模型回复了反问，已改用「{rule}」模式重试 · 可点击回退',
        'rules.balanced': '均衡（默认）',
        'rules.minimal': '简洁',
        'rules.technical': '技术',
        'rules.intentFirst': '意图优先',
        'rules.balancedHint': '适合日常草稿或拿不准选哪个模式时：补齐目标、输入、范围、输出与质量标准，只添加与任务有关的细节，通常约为原文的 1.2–3 倍。',
        'rules.minimalHint': '适合只想润色措辞、不想改变原文结构和长度时：尽量保留原句，只消除歧义和修正表达，通常不超过原文的 1.8 倍。',
        'rules.technicalHint': '适合写代码、接口、测试、自动化等技术需求：补全输入、环境、约束、交付物与验收标准，不擅自添加技术栈或功能范围。',
        'rules.intentFirstHint': '适合很模糊的一句话草稿，或希望得到完整执行说明时：先推断真正目标，再按目标、输入、范围、方法、输出、质量标准扩写，通常可达原文的 2–5 倍；保留事实与约束。',
        'rules.abbr.balanced': '均',
        'rules.abbr.minimal': '简',
        'rules.abbr.technical': '技',
        'rules.abbr.intentFirst': 'MNC',
        'rules.menu': '切换增强模式',
        'rules.group': '内置模式',
        'rules.current': '当前模式：{name}（点击切换）',
        'rules.switched': '已切换到「{name}」',
        'rules.saveFailed': '切换模式失败。',
        'rules.saveFailedWith': '切换模式失败：{reason}',
        'error.empty': '请先输入需要增强的提示词草稿。',
        'error.nonText': '草稿必须是文本字符串。',
        'error.tooLong': '草稿超过 {limit} 字符上限，请精简后重试。',
        'error.noModel': '当前没有可用的模型选择，请先在输入栏选择一个模型。',
        'error.timeout': '模型请求超时，请重试。',
        'error.credentials': '当前模型尚未配置可用的凭据，请在「设置 → 模型」中补齐后重试。',
        'error.rateLimit': '模型接口限流，请稍后重试。',
        'error.contextWindow': '草稿超出当前模型的上下文窗口，请缩短后重试。',
        'error.modelUnavailable': '当前会话选择的模型未启用或不可用，请重新选择模型。',
        'error.quota': '当前账户额度不足，请检查用量后重试。',
        'error.network': '模型请求网络中断，请重试。',
        'error.unavailable': '当前运行的 Harness 未提供模型服务，无法增强提示词。',
        'error.emptyOutput': '模型没有返回可用的提示词，草稿保持不变。',
        'settings.title': '提示词增强（MNC）',
        'settings.description': '用当前会话的模型把输入框里的草稿改写成更清晰、更完整的提示词，保留原意与关键约束，然后原地放回输入框；不会自动发送。设置保存后立即生效。',
        'settings.note': '仅改写文字草稿，不读取图片或附件内容；改写结果由模型生成，提交前请复核。快捷键由插件自行监听，不会出现在宿主的快捷键中心，也不自动检测冲突。',
        'settings.loading': '正在读取设置…',
        'settings.loadFailed': '读取设置失败，请刷新页面后重试。',
        'settings.model.title': '固定使用单独的改写模型',
        'settings.model.hint': '关闭时跟随当前会话选择的模型。开启后，每次增强都使用下面选定的模型；尚未选择服务商与模型时仍跟随当前会话。',
        'settings.model.selectLabel': '选择改写模型',
        'settings.model.placeholder': '选择服务商与模型',
        'settings.model.loading': '正在读取可用模型…',
        'settings.model.empty': '当前没有可选择的模型。',
        'settings.model.loadError': '读取模型列表失败；仍可保存其他设置，稍后刷新页面重试。',
        'settings.rules.title': '增强模式',
        'settings.rules.hint': '四种模式共享同一套安全约定：不回答草稿、不反问、保留原意与关键约束。选择建议：日常默认用均衡；只想小幅润色用简洁；代码与工程需求用技术；模糊草稿或需要完整执行说明用意图优先。可在输入框的徽标、右键或模式快捷键切换；输入框文本为空时，增强按钮、模式徽标和提示都会隐藏。',
        'settings.context.title': '参考之前的对话',
        'settings.context.hint': '开启后会把当前会话中最近的文字消息作为数据参考，帮助处理“继续”“这个方案”等指代，并保留已经确认的约束。',
        'settings.shortcut.title': '启用快捷键',
        'settings.shortcut.masterHint': '快捷键总开关：关闭后，增强快捷键与模式切换快捷键都不生效。',
        'settings.shortcut.inputLabel': '增强快捷键组合',
        'settings.shortcut.placeholder': '例如 Mod+Shift+E',
        'settings.shortcut.hint': '格式为修饰键加一个按键，例如 Mod+Shift+E（macOS 上 Mod 为 Cmd，其他系统为 Ctrl）。留空可暂时停用组合键；点击按钮始终可用。快捷键不会出现在宿主快捷键中心，也不自动检测冲突。',
        'settings.shortcutInvalid': '快捷键格式不正确，应形如 Mod+Shift+E。',
        'settings.ruleShortcut.title': '启用模式切换快捷键',
        'settings.ruleShortcut.inputLabel': '模式切换快捷键组合',
        'settings.ruleShortcut.placeholder': '例如 Mod+Alt+R',
        'settings.ruleShortcut.hint': '按下打开模式菜单；用 ↑/↓ 选择、Enter 应用、Esc 关闭。输入框文本为空时不会打开菜单。快捷键由插件自行监听，不会出现在宿主快捷键中心，也不自动检测冲突。',
        'settings.ruleShortcutInvalid': '模式快捷键格式不正确，应形如 Mod+Alt+R。',
        'settings.save': '保存设置',
        'settings.saving': '正在保存…',
        'settings.saved': '已保存，设置立即生效。',
        'settings.saveFailed': '保存设置失败，请稍后重试。',
      },
      en: {
        'nav': 'MNC prompt enhance',
        'label.idle': 'Enhance the draft (mode: {rule})',
        'label.busy': 'Click to stop',
        'label.undo': 'Restore the prompt from before enhancement',
        'label.contextAware': '{base} (used this session\'s context)',
        'label.contextAwareNext': '{base} (the next run will use this session\'s context)',
        'state.empty': 'Type a prompt draft first.',
        'state.failed': 'Enhancement failed; the draft is unchanged.',
        'state.failedWith': 'Enhancement failed: {reason}. Click to retry.',
        'state.busy': 'Click to stop',
        'state.retry': 'Retry',
        'state.cancelled': 'Enhancement stopped; the draft is unchanged.',
        'state.stale': 'The enhancement finished, but the draft changed in the meantime, so it was not applied.',
        'state.refused': 'The composer refused the replacement; the draft is unchanged.',
        'state.transport': 'The enhancement endpoint is unavailable (HTTP {status}); check that the plugin is enabled.',
        'state.unchanged': 'No changes needed',
        'state.question': 'The model only asked a question, so the original draft was kept.',
        'state.status.balanced': 'Enhanced with the balanced mode · click to undo',
        'state.status.minimal': 'Enhanced with the minimal mode · click to undo',
        'state.status.technical': 'Enhanced with the technical mode · click to undo',
        'state.status.intentFirst': 'Enhanced with Intent-first · click to undo',
        'state.status.retried': 'The model asked a question, so the {rule} mode was retried · click to undo',
        'rules.balanced': 'Balanced (default)',
        'rules.minimal': 'Minimal',
        'rules.technical': 'Technical',
        'rules.intentFirst': 'Intent-first',
        'rules.balancedHint': 'Best for everyday drafts or when unsure which mode to choose: fills in goal, inputs, scope, output and quality bar, adding only task-relevant detail — usually about 1.2–3× the draft.',
        'rules.minimalHint': 'Best when you only want to polish wording without changing structure or length: keeps your phrasing and makes the smallest useful edits, usually no more than about 1.8× the draft.',
        'rules.technicalHint': 'Best for code, APIs, tests and automation: completes inputs, environment, constraints, deliverables and acceptance checks without adding an unrequested stack or feature scope.',
        'rules.intentFirstHint': 'Best for a very thin draft or when you want a complete execution brief: infers the real goal, then expands goal, inputs, scope, method, output and quality bar — usually about 2–5× the draft while preserving facts and constraints.',
        'rules.abbr.balanced': 'B',
        'rules.abbr.minimal': 'Min',
        'rules.abbr.technical': 'T',
        'rules.abbr.intentFirst': 'MNC',
        'rules.menu': 'Switch enhancement mode',
        'rules.group': 'Built-in modes',
        'rules.current': 'Current mode: {name} (click to switch)',
        'rules.switched': 'Switched to "{name}"',
        'rules.saveFailed': 'Could not switch the mode.',
        'rules.saveFailedWith': 'Could not switch the mode: {reason}',
        'error.empty': 'Type a prompt draft first.',
        'error.nonText': 'The draft must be a text string.',
        'error.tooLong': 'The draft exceeds the {limit}-character limit; shorten it and try again.',
        'error.noModel': 'No model is selected. Choose one in the composer first.',
        'error.timeout': 'The model request timed out; try again.',
        'error.credentials': 'The current model has no usable credentials. Configure one in Settings → Models and try again.',
        'error.rateLimit': 'The model endpoint is rate-limiting requests; try again later.',
        'error.contextWindow': 'The draft exceeds the current model\'s context window; shorten it and try again.',
        'error.modelUnavailable': 'The selected model is not enabled or unavailable; choose another model.',
        'error.quota': 'The account quota is exhausted; check usage and try again.',
        'error.network': 'The model request lost its network connection; try again.',
        'error.unavailable': 'The running Harness does not provide a model service, so the draft could not be enhanced.',
        'error.emptyOutput': 'The model returned no usable prompt; the draft is unchanged.',
        'settings.title': 'MNC prompt enhance',
        'settings.description': 'Uses the current session model to rewrite the composer draft into a clearer, fuller prompt while keeping its intent and key constraints, then puts it back without sending. Saved settings apply immediately.',
        'settings.note': 'Only text drafts are rewritten; images and attachment contents are not read. Rewrites are model-generated, so review before sending. The shortcut is handled by this plugin and does not appear in the host shortcut center or detect conflicts automatically.',
        'settings.loading': 'Loading settings…',
        'settings.loadFailed': 'Could not load settings. Refresh the page and try again.',
        'settings.model.title': 'Use a dedicated rewrite model',
        'settings.model.hint': 'Off follows the model selected by the current conversation. On always uses the model chosen below; until both a provider and a model are chosen, it still follows the conversation.',
        'settings.model.selectLabel': 'Choose a rewrite model',
        'settings.model.placeholder': 'Choose a provider and model',
        'settings.model.loading': 'Loading available models…',
        'settings.model.empty': 'No models are available right now.',
        'settings.model.loadError': 'Could not load the model list. Other settings can still be saved; refresh the page to retry.',
        'settings.rules.title': 'Enhancement mode',
        'settings.rules.hint': 'All four modes share the same safety contract: do not answer the draft, do not ask the user a question, and preserve intent and hard constraints. Which to choose: Balanced for everyday use; Minimal for light polishing; Technical for code and engineering; Intent-first for vague drafts or a complete execution brief. Switch from the composer badge, right-click, or the mode shortcut; all controls and notices are hidden while the composer is empty.',
        'settings.context.title': 'Use earlier messages',
        'settings.context.hint': 'When on, recent text turns from this conversation are included as data to resolve references such as “continue” and keep settled constraints.',
        'settings.shortcut.title': 'Enable shortcut',
        'settings.shortcut.masterHint': 'Shortcut master switch: when off, both the enhance shortcut and the mode-switch shortcut do nothing.',
        'settings.shortcut.inputLabel': 'Enhance shortcut combination',
        'settings.shortcut.placeholder': 'For example Mod+Shift+E',
        'settings.shortcut.hint': 'Use modifiers plus one key, such as Mod+Shift+E (Mod is Cmd on macOS and Ctrl elsewhere). Leave it empty to disable the shortcut while the button still works. The shortcut does not appear in the host shortcut center or detect conflicts automatically.',
        'settings.shortcutInvalid': 'Use a valid combination such as Mod+Shift+E.',
        'settings.ruleShortcut.title': 'Enable mode-switch shortcut',
        'settings.ruleShortcut.inputLabel': 'Mode-switch shortcut combination',
        'settings.ruleShortcut.placeholder': 'For example Mod+Alt+R',
        'settings.ruleShortcut.hint': 'Press it to open the mode menu; use ↑/↓ to choose, Enter to apply, and Esc to close. It does nothing while the composer text is empty. The shortcut is handled by this plugin and does not appear in the host shortcut center or detect conflicts automatically.',
        'settings.ruleShortcutInvalid': 'Use a valid combination such as Mod+Alt+R.',
        'settings.save': 'Save settings',
        'settings.saving': 'Saving…',
        'settings.saved': 'Saved. Settings are now active.',
        'settings.saveFailed': 'Could not save settings. Try again later.',
      },
    };

    function apply(ctx) {
      const t = ctx.locale.bind(NS);
      let liveModels = null;
      ctx.inject(['remote.models'], (scope) => {
        liveModels = scope.remote?.models ?? null;
        return () => { liveModels = null; };
      });

      ctx.effect(installStyles, `${PLUGIN_ID}: styles`);
      ctx.effect(() => ctx.locale.register(NS, DICTIONARIES), `${PLUGIN_ID}: dictionaries`);
      ctx.effect(() => { refreshPrefs(); }, `${PLUGIN_ID}: initial preferences`);

      const getCatalog = () => {
        let models = liveModels;
        if (models === null) {
          try { models = ctx.remote.models; } catch { models = null; }
        }
        if (models !== null && typeof models?.catalog === 'function') return () => models.catalog();
        try {
          const session = ctx.remote.session;
          if (session !== null && typeof session?.modelCatalog === 'function') return () => session.modelCatalog();
        } catch {}
        return null;
      };

      ctx.slots.inject('conversation.input.right', () =>
        ctx.slots.register({ name: 'conversation.input.right', id: `${PLUGIN_ID}:enhance`, order: 50, locale: NS }, EnhanceControl));

      const Section = (props) => h(SettingsSection, { ...props, t, getCatalog });
      ctx.slots.inject('settings.section', () =>
        ctx.slots.register({ name: 'settings.section', id: `${PLUGIN_ID}:settings`, order: 50, label: () => t('nav'), locale: NS }, Section));

      ctx.effect(() => {
        if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return undefined;
        const onKeyDown = (event) => {
          if (event.defaultPrevented === true || event.isComposing === true) return;
          const target = event.target;
          if (target !== null && target !== undefined && typeof target.closest === 'function') {
            try {
              if (target.closest('input, select, textarea, [role="dialog"]')) return;
            } catch {
              // A synthetic or non-Element target: fall through to the normal path.
            }
          }
          const prefs = prefsStore.get();
          if (prefs[K.shortcutEnabled] === false) return;
          const combo = prefs[K.shortcut];
          if (typeof combo === 'string' && combo.trim().length > 0 && matchesShortcut(event, combo)) {
            const trigger = taskStore.activeTrigger();
            if (typeof trigger === 'function' && trigger() === true) {
              event.preventDefault();
              return;
            }
          }
          if (prefs[K.ruleShortcutEnabled] !== false) {
            const ruleCombo = prefs[K.ruleShortcut];
            if (typeof ruleCombo === 'string' && ruleCombo.trim().length > 0 && matchesShortcut(event, ruleCombo)) {
              const open = taskStore.activeRuleMenu();
              if (typeof open === 'function' && open() === true) event.preventDefault();
            }
          }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
      }, `${PLUGIN_ID}: shortcut`);
    }

    const plugin = {
      name: PLUGIN_ID,
      inject: ['slots', 'locale', 'remote', 'remote.session'],
      apply,
    };
    Object.defineProperty(plugin, '__testing', {
      value: Object.freeze({
        matchesShortcut,
        textWithoutShell,
        stripChipLabels,
        planDraftReplacement,
        draftForModel,
        canonicalRuleSet,
        isDraftPresent,
        RULE_IDS,
        DEFAULT_PREFS,
        createTaskStore,
        DICTIONARIES,
        WHALE_TAIL_PATH,
        WHALE_SILHOUETTE_PATH,
        WHALE_VIEWBOX,
      }),
    });
    return plugin;
  },
});
