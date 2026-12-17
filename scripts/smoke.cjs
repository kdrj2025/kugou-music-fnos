// 用 jsdom 在真实服务上跑一遍首页脚本，检查是否执行成功并渲染出内容
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('node:fs');
const BASE = process.argv[2] || 'http://127.0.0.1:3098';
const WEB = process.argv[3] || require('node:path').resolve(__dirname, '../web');

(async () => {
  // 先建会话拿 cookie
  const st = await fetch(`${BASE}/app/kugou-music/api/state`);
  const cookie = (st.headers.getSetCookie?.() || []).map(c => c.split(';')[0]).join('; ');
  const jar = cookie || '';
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => errors.push('jsdomError: ' + (e.message || e)));
  vc.on('error', (...a) => errors.push('console.error: ' + a.join(' ')));

  const html = fs.readFileSync(`${WEB}/index.html`, 'utf8');
  const dom = new JSDOM(html, {
    url: `${BASE}/app/kugou-music/`,
    runScripts: 'dangerously',
    resources: undefined,
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(win) {
      win.fetch = (url, opts = {}) => {
        const u = String(url).startsWith('http') ? String(url) : `${BASE}${url}`;
        const o = { ...opts, headers: { ...(opts.headers || {}), cookie: jar } };
        return fetch(u, o);
      };
      win.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
      win.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
      win.HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
      win.HTMLMediaElement.prototype.pause = function () {};
      win.HTMLMediaElement.prototype.load = function () {};
      win.Audio = function () { return win.document.createElement('audio'); };
      win.requestAnimationFrame = cb => setTimeout(() => cb(Date.now()), 16);
      win.cancelAnimationFrame = id => clearTimeout(id);
      win.scrollTo = () => {};
      win.alert = () => {};
    },
  });
  // 手动注入三个脚本（jsdom 不加载外链资源）
  for (const f of ['app.js']) {
    const code = fs.readFileSync(`${WEB}/${f}`, 'utf8');
    try { dom.window.eval(code); } catch (e) { errors.push(`eval ${f}: ${e.message}`); }
  }
  await new Promise(r => setTimeout(r, 2500));
  const doc = dom.window.document;
  const text = doc.body.textContent.replace(/\s+/g, ' ');
  const picked = ['推荐', '每日推荐', '红心', '电台分类', '本地曲库', '下载'].filter(k => text.includes(k));
  const navCount = doc.querySelectorAll('[data-view],button,a').length;
  console.log('渲染文本长度:', text.length);
  console.log('命中的关键文案:', picked.join(' / ') || '(无)');
  console.log('可交互节点数:', navCount);
  console.log('脚本错误:', errors.length ? '\n  ' + errors.slice(0, 6).join('\n  ') : '无');
  dom.window.close();
})();
