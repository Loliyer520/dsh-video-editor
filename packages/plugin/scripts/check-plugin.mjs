// 标准 DSH 插件格式自检：校验仓库根 package.json 的 dsh 声明、cordis.patch.yml 结构、
// dist/plugin 产物完整性，全部通过才允许发布/提交。零依赖（不引 yaml 库，patch 只做结构检查）。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const errors = [];
const ok = (msg) => console.log('  ✓ ' + msg);
const bad = (msg) => { errors.push(msg); console.log('  ✗ ' + msg); };
const has = (p) => fs.existsSync(path.join(ROOT, p));

console.log('[check-plugin] package.json 声明');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
pkg.type === 'module' ? ok('type: module') : bad('缺 type: module');
has(pkg.main) ? ok(`main: ${pkg.main}`) : bad(`main 不存在: ${pkg.main}`);
for (const [k, v] of Object.entries(pkg.exports ?? {})) {
  if (typeof v === 'string' && !has(v)) bad(`exports["${k}"] 不存在: ${v}`);
}
ok('exports 路径均已检查');
for (const f of pkg.files ?? []) has(f) ? ok(`files: ${f}`) : bad(`files 项不存在: ${f}`);
const patchRel = pkg.dsh?.bundle?.patch;
patchRel && has(patchRel) ? ok(`dsh.bundle.patch: ${patchRel}`) : bad('dsh.bundle.patch 缺失或文件不存在');
pkg.dsh?.client?.platform === 'web' ? ok('dsh.client.platform: web') : bad('dsh.client.platform 应为 web');
Array.isArray(pkg.dsh?.client?.inject) && pkg.dsh.client.inject.length
  ? ok('dsh.client.inject: ' + pkg.dsh.client.inject.join(', '))
  : bad('dsh.client.inject 应为非空数组');
pkg.engines?.dsh ? ok(`engines.dsh: ${pkg.engines.dsh}`) : bad('缺 engines.dsh（plugin-manager 安装时校验）');
pkg.engines?.node ? ok(`engines.node: ${pkg.engines.node}`) : bad('缺 engines.node');
pkg.license === 'MIT' && has('LICENSE') ? ok('license: MIT + LICENSE 文件') : bad('license 声明与 LICENSE 文件需齐备');

console.log('[check-plugin] cordis.patch.yml 结构');
const patch = fs.readFileSync(path.join(ROOT, patchRel ?? 'cordis.patch.yml'), 'utf8');
const rows = [...patch.matchAll(/^- id:\s*(\S+)/gm)].map((m) => m[1]);
rows.length ? ok(`override/insert 行 ${rows.length} 条（首条 ${rows[0]}）`) : bad('patch 没有任何 "- id:" 行');
const inserts = [...patch.matchAll(/- insert:/gm)].length;
inserts ? ok(`insert 行 ${inserts} 条`) : bad('patch 没有 "- insert:" 行（本插件需要插入 djian）');
const insertBlock = /- insert:[\s\S]*?(?=^  - id:|^\S|\z)/m.exec(patch)?.[0] ?? '';
for (const field of ['- id:', 'name:', 'config:']) {
  insertBlock.includes(field) ? ok(`insert 含 ${field}`) : bad(`insert 缺 ${field}`);
}
if (/vendor:\s|^\s*services:/m.test(patch)) bad('patch 仍含 DSHL 私有扩展（vendor: 依赖 / services:）');
else ok('无 DSHL 私有扩展');
if (/\{\{cwd\}\}/.test(patch)) bad('patch 含已移除的 {{cwd}} 模板变量（DSH 0.3 会导致首轮组装失败）');
else ok('不含已移除的 {{cwd}} 模板变量');

console.log('[check-plugin] dist/plugin 产物');
for (const p of ['dist/plugin/index.js', 'dist/plugin/client.js', 'dist/plugin/cordis.patch.yml']) {
  has(p) ? ok(p) : bad(`产物缺失: ${p}（先跑 npm run build:plugin）`);
}
if (has('dist/plugin/index.js') && has('dist/plugin/cordis.patch.yml')) {
  fs.readFileSync(path.join(ROOT, 'dist/plugin/cordis.patch.yml'), 'utf8') === patch
    ? ok('dist 内 patch 与根一致')
    : bad('dist/plugin/cordis.patch.yml 过期（重新 build:plugin）');
}
for (const p of [
  'dist/plugin/vendor/node_modules/@djian/webui/server/index.mjs',
  'dist/plugin/vendor/node_modules/@djian/engine/dist/render.js',
  'dist/plugin/vendor/node_modules/@djian/engine/package.json',
]) has(p) ? ok(p) : bad(`vendor 缺失: ${p}`);
for (const p of [
  'dist/plugin/skills/djian-edit/SKILL.md',
  'dist/plugin/skills/djian-style/SKILL.md',
  'dist/plugin/skills/djian-style/styles/README-ATTRIBUTION.md',
]) has(p) ? ok(p) : bad(`技能缺失: ${p}`);
const clientSrc = fs.readFileSync(path.join(ROOT, 'dist/plugin/client.js'), 'utf8');
const clientHead = clientSrc.slice(0, 200);
clientHead.includes('__ModuleLoader__.load') && clientHead.includes('"djian"')
  ? ok('client.js 符合 ModuleLoader 契约（id=djian）')
  : bad('client.js 不符合 ModuleLoader 契约');
if (/__(?:SECRET|CLIENT|DOM)_INTERNALS/.test(clientSrc)) {
  bad('client.js 内联了 React 版本私有内部字段（无法同时兼容 DSH 0.2/React 18 与 0.3/React 19）');
} else {
  ok('client.js 无 React 版本私有内部字段（双兼容 React 18 / 19）');
}

console.log('[check-plugin] 版本一致性');
try {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'packages/pack/src/manifest.json'), 'utf8'));
  manifest.version === pkg.version
    ? ok(`根与整合包 manifest 同版本 ${pkg.version}`)
    : bad(`版本不一致：根 ${pkg.version} vs 整合包 ${manifest.version}`);
} catch (e) { bad('manifest.json 读取失败: ' + e.message); }

if (errors.length) {
  console.error(`\n[check-plugin] FAIL：${errors.length} 项不通过`);
  process.exit(1);
}
console.log('\n[check-plugin] PASS：标准 DSH 插件格式自检全部通过');
