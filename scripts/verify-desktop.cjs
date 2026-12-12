// Run after pnpm build. Exercise the packaged renderer, preload and watchers
// together in a hidden Electron window, isolated from the user's vault.
const { app } = require('electron');
const { once } = require('node:events');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { setTimeout: sleep } = require('node:timers/promises');
const { CoderRecVault } = require('../packages/core/dist/index.js');

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'coderrec-desktop-'));
app.setPath('userData', temp);
process.env.CODERREC_VAULT = path.join(temp, 'vault');
delete process.env.ELECTRON_RENDERER_URL;
delete process.env.CODERREC_SMOKE_TEST;

async function verify() {
  const vault = new CoderRecVault();
  await vault.ensureInitialized();
  const problem = await vault.upsertProblem({
    id: 'test', title: 'Problem', statement: 'First statement', editorial: 'Original',
  });
  const tpl = await vault.upsertTemplate({ id: 'template', title: 'Template', content: 'Original' });
  const sheet = await vault.upsertContest({ id: 'contest', title: 'Contest', reflection: 'Original' });
  const folder = path.join(vault.rootDir, problem.folderPath);

  const created = once(app, 'browser-window-created');
  require('../apps/desktop/out/main/index.js');
  const [, win] = await created;
  win.show = () => {};
  const web = win.webContents;
  await once(web, 'did-finish-load');
  const run = (expr) => web.executeJavaScript(expr);
  const waitFor = async (expr) => {
    for (let i = 0; i < 100; i++) {
      if (await run(expr)) return;
      await sleep(60);
    }
    assert.fail(`Timeout: ${expr}\n${await run('document.body.innerText')}`);
  };
  const title = `document.querySelector('main input[type=text]')`;
  const changeTitle = () => run(`{
    const el = ${title};
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, 'Draft');
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }`);
  const button = (text) => `[...document.querySelectorAll('button')].find(b => b.innerText.includes('${text}'))`;
  const hasText = (text) => `document.querySelector('main')?.innerText.includes('${text}')`;
  await waitFor(`${title}?.value === 'Problem'`);
  const tabs = `[...document.querySelectorAll('main .apple-segmented-btn')]`;
  const activeTab = `${tabs}.find(b => b.classList.contains('active'))?.innerText`;
  const entry = (id) => `[...document.querySelectorAll('.group span')].find(s => s.innerText === '${id}')`;
  assert.deepEqual(await run(`${tabs}.slice(0, 4).map(b => b.innerText)`),
    ['题面', '题解复盘', '代码评测', '分屏工作台']);
  assert.equal(await run(activeTab), '题面');
  assert.ok(await run(hasText('First statement')));
  await run(`${button('分屏工作台')}.click()`);
  await waitFor(hasText('Original'));
  await vault.upsertProblem({ id: 'other', title: 'Other', statement: 'Second statement' });
  await waitFor(`!!${entry('other')}`);
  assert.equal(await run(activeTab), '分屏工作台');
  await run(`${entry('other')}.click()`);
  await waitFor(hasText('Second statement'));
  assert.equal(await run(activeTab), '题面');
  await run(`${button('代码评测')}.click()`);
  await waitFor(hasText('运行评测'));
  await run(`${entry('test')}.click()`);
  await waitFor(hasText('First statement'));
  assert.equal(await run(activeTab), '题面');
  await run(`${button('分屏工作台')}.click()`);
  await waitFor(hasText('Original'));
  console.log('Default statement view, tab order and problem switching passed.');

  await changeTitle();
  await fs.promises.writeFile(path.join(folder, 'editorial.md'), 'Updated editorial');
  await waitFor(hasText('Updated editorial'));
  assert.equal(await run(`${title}.value`), 'Draft');

  await run(`{
    window.syncs = 0;
    const target = document.querySelector('header button[aria-label="同步"]');
    new MutationObserver(() => { if (target.ariaBusy === 'true') window.syncs++; })
      .observe(target, { attributes: true, attributeFilter: ['aria-busy'] });
  }`);
  for (const action of [
    `document.querySelector('header button[aria-label="同步"]').click()`,
    `window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F5', cancelable: true }))`,
    `window.dispatchEvent(new KeyboardEvent('keydown', { key: 'r', ctrlKey: true, cancelable: true }))`,
  ]) {
    const idle = `document.querySelector('header button[aria-label="同步"]').ariaBusy === 'false'`;
    await waitFor(idle);
    const count = await run('window.syncs');
    const result = await run(action);
    if (action.includes('keydown')) assert.equal(result, false, 'Expected reload to be canceled');
    await waitFor(`window.syncs > ${count} && ${idle}`);
    assert.equal(await run(`${title}.value`), 'Draft');
  }

  const md = path.join(folder, 'problem.md');
  const raw = await fs.promises.readFile(md, 'utf8');
  await fs.promises.writeFile(md, raw.replace('title: Problem', 'title: External'));
  await waitFor(hasText('保留本地'));
  assert.equal(await run(`${button('保存修改')}.disabled`), true);
  await run(`${button('采用磁盘')}.click()`);
  await waitFor(`${title}.value === 'External'`);

  // Keep the unsaved second solution when the first changes, then explicitly
  // resolve a same-filename conflict and check both files on disk.
  await run(`document.querySelector('button[title^="新增解法文件"]').click()`);
  const main = path.join(folder, 'solutions', 'main.cpp');
  const second = path.join(folder, 'solutions', 'brute.cpp');
  await fs.promises.writeFile(main, '// other file');
  await fs.promises.writeFile(second, '// conflicting file');
  await waitFor(hasText('保留本地'));
  await run(`${button('保留本地')}.click()`);
  await waitFor(`!${button('保存修改')}.disabled`);
  await run(`${button('保存修改')}.click()`);
  await waitFor(hasText('已同步'));
  const saved = await vault.getProblem(problem.id);
  assert.equal(saved.solutions.find((s) => s.filename === 'main.cpp').content, '// other file');
  assert.match(saved.solutions.find((s) => s.filename === 'brute.cpp').content, /int main/);
  assert.equal(saved.editorial, 'Updated editorial');

  for (const [nav, doc, save] of [['算法模板库', tpl, '保存模板'], ['Contest', sheet, '保存训练单']]) {
    await run(`${button(nav)}.click()`);
    await waitFor(`${title}?.value === '${doc.title}'`);
    await changeTitle();
    await fs.promises.appendFile(path.join(vault.rootDir, doc.filePath), '\nExternal notes');
    await waitFor(hasText('External notes'));
    assert.equal(await run(`${title}.value`), 'Draft');
    await run(`${button(save)}.click()`);
    await waitFor(hasText('已保存'));
    assert.match(await fs.promises.readFile(path.join(vault.rootDir, doc.filePath), 'utf8'), /External notes/);
  }
  console.log('Desktop sync, shortcuts, draft protection and conflict resolution passed.');
}

const timeout = setTimeout(() => app.exit(1), 45000);
verify().then(() => app.exit(0), (err) => {
  console.error(err);
  app.exit(1);
}).finally(() => clearTimeout(timeout));
app.on('quit', () => {
  fs.rmSync(temp, { recursive: true, force: true });
});
