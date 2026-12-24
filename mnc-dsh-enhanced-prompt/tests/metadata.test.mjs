import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const patch = fs.readFileSync(path.join(root, 'cordis.patch.yml'), 'utf8');
const hostSource = fs.readFileSync(path.join(root, 'index.js'), 'utf8');
const clientSource = fs.readFileSync(path.join(root, 'client.js'), 'utf8');
const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
const notice = fs.readFileSync(path.join(root, 'NOTICE.md'), 'utf8');

test('manifest and bundle patch identify the plugin consistently', () => {
  assert.equal(manifest.name, 'mnc-dsh-enhanced-prompt');
  assert.equal(manifest.type, 'module');
  assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml');
  assert.equal(manifest.dsh.client.platform, 'web');
  assert.equal(manifest.exports['.'], './index.js');
  assert.equal(manifest.exports['./client'], './client.js');
  assert.equal(manifest.exports['./icon'], './icon.svg');
  assert.match(patch, /id:\s*mnc-dsh-enhanced-prompt/);
  assert.match(patch, /name:\s*mnc-dsh-enhanced-prompt/);
  assert.doesNotMatch(patch, /dsh-prompt-rewriter/);
});

test('every runtime module and asset is listed in package files', () => {
  for (const entry of ['index.js', 'rules.mjs', 'mnc-intent-first-rules.mjs', 'client.js', 'cordis.patch.yml', 'locale/*.json', 'icon.svg', 'README.md', 'LICENSE', 'NOTICE.md']) {
    assert.ok(manifest.files.includes(entry), `missing from files: ${entry}`);
  }
  const required = ['index.js', 'rules.mjs', 'mnc-intent-first-rules.mjs', 'client.js', 'package.json', 'cordis.patch.yml', 'README.md'];
  for (const file of required) {
    assert.ok(fs.statSync(path.join(root, file)).isFile(), `missing file: ${file}`);
  }
});

test('locales and icon are valid and non-empty', () => {
  for (const locale of ['zh', 'en']) {
    const data = JSON.parse(fs.readFileSync(path.join(root, 'locale', `${locale}.json`), 'utf8'));
    assert.ok(data.meta.title.length > 0);
    assert.ok(data.meta.description.length > 0);
  }
  const iconPath = path.join(root, manifest.icon);
  assert.ok(fs.statSync(iconPath).size > 100);
  assert.ok(fs.statSync(iconPath).size <= 256 * 1024);
  assert.match(fs.readFileSync(iconPath, 'utf8'), /^<svg[\s>]/);
  assert.equal(fs.statSync(iconPath).size, fs.statSync(path.join(root, 'icon.svg')).size);
});

test('plugin descriptions name all four modes and their use cases', () => {
  const zh = JSON.parse(fs.readFileSync(path.join(root, 'locale/zh.json'), 'utf8')).meta.description;
  const en = JSON.parse(fs.readFileSync(path.join(root, 'locale/en.json'), 'utf8')).meta.description;
  assert.match(zh, /均衡（日常默认）/);
  assert.match(zh, /简洁（小幅润色）/);
  assert.match(zh, /技术（代码与工程）/);
  assert.match(zh, /意图优先（把模糊草稿扩成完整需求）/);
  assert.match(en, /Balanced \(everyday default\)/);
  assert.match(en, /Minimal \(light polish\)/);
  assert.match(en, /Technical \(code and engineering\)/);
  assert.match(en, /Intent-first \(turn a vague draft into a complete request\)/);
  assert.match(readme, /\| \*\*意图优先\*\* \| MNC \|/);
});

test('host source contains no legacy prompt-enhance route and client uses only the new prefix', () => {
  assert.doesNotMatch(hostSource, /\/api\/prompt-enhance/);
  assert.doesNotMatch(clientSource, /\/api\/prompt-enhance/);
  assert.doesNotMatch(clientSource, /id:\s*['"]prompt-enhance/);
  assert.match(hostSource, /\/api\/mnc-dsh-enhanced-prompt/);
  assert.match(clientSource, /\/api\/mnc-dsh-enhanced-prompt/);
});

test('runtime dependencies and DSH compatibility are declared', () => {
  assert.equal(manifest.dependencies['@deepseek-ai/schemastery'], '^3.18.1');
  assert.equal(manifest.engines.node, '>=22.0.0');
  assert.ok(manifest.engines.dsh.length > 0);
  assert.ok(manifest.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-conversation'));
  assert.ok(manifest.dsh.client.inject.includes('@deepseek-ai/dsh-client-locale'));
});

test('public descriptions and source comments omit the third-party animation package name', () => {
  const descriptionTexts = [
    readme,
    notice,
    clientSource,
    JSON.stringify(manifest.description),
    ...['zh', 'en'].map((locale) => fs.readFileSync(path.join(root, 'locale', `${locale}.json`), 'utf8')),
  ];
  for (const text of descriptionTexts) assert.doesNotMatch(text, /dsh-status-rotator/iu);
});
