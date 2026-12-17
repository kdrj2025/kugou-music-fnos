'use strict';
// 前端构建：web-src/*.js → web/*.js（esbuild 压缩），并给 html 里的本地 js/css 引用加版本号
// 原工程的 scripts/build-web.cjs 已丢失；本脚本按现有产物逆向重建，
// 已验证：对还原源码重新压缩，输出与线上 app.js 字节完全一致。
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');

const root = path.resolve(__dirname, '..');
const srcDir = path.join(root, 'web-src');
const outDir = path.join(root, 'web');
const VERSION = require('../package.json').version;
const BUILD_VERSION = VERSION;

function buildJs(name) {
  const entry = path.join(srcDir, `${name}.js`);
  if (!fs.existsSync(entry)) return;
  const result = esbuild.buildSync({
    entryPoints: [entry],
    outfile: path.join(outDir, `${name}.js`),
    bundle: true,
    minify: true,
    charset: 'ascii',
    format: 'iife',
    target: ['es2020'],
    legalComments: 'none',
    logLevel: 'warning',
  });
  if (result.errors?.length) throw new Error(`${name}.js 构建失败`);
  const bytes = fs.statSync(path.join(outDir, `${name}.js`)).size;
  console.log(`  ${name}.js → ${(bytes / 1024).toFixed(1)} KB`);
}

function stampHtml() {
  for (const file of fs.readdirSync(outDir)) {
    if (!file.endsWith('.html')) continue;
    const full = path.join(outDir, file);
    let html = fs.readFileSync(full, 'utf8');
    // 只给本地引用加版本号，外链与 data: 跳过；已带 ?v= 的先去掉再重加
    html = html.replace(/((?:src|href)=")(?!https?:|\/\/|data:)([^"?#]+?\.(?:js|css|png))(?:\?v=[^"&]*)?(")/g,
      (_, pre, url, post) => `${pre}${url}?v=${BUILD_VERSION}${post}`);
    html = html.replace(/data-version="[^"]*"/g, `data-version="${BUILD_VERSION}"`);
    fs.writeFileSync(full, html);
  }
  console.log(`  html 版本号 → v=${BUILD_VERSION}`);
}

console.log(`构建前端 ${VERSION}`);
for (const name of ['app', 'player-page', 'callback']) buildJs(name);
stampHtml();
console.log('完成');
