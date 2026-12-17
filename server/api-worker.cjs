'use strict';
const path = require('node:path');
const root = process.env.KUGOU_SOURCE_ROOT || path.resolve(__dirname, 'vendor/kugou');
const { createRequest } = require(path.join(root, 'util/request'));
const axios = require('axios');
axios.defaults.timeout = 35000;
const { appid, clientver } = require(path.join(root, 'util'));
const { describeUpstreamError } = require('./upstream-error.cjs');
process.on('message', async ({ id, method, params }) => {
  try {
    if (!/^[a-z][a-z0-9_]*$/.test(method)) throw new Error('无效接口');
    const fn = require(path.join(root, 'module', method + '.js'));
    let result;
    result = await fn(params, createRequest);
    process.send({ id, ok: true, result });
  } catch (e) {
    const b = e?.body || {};
    process.send({
      id,
      ok: false,
      error: {
        status: e?.status || 502,
        error_code: b.error_code || 0,
        msg: describeUpstreamError(e),
        ssaCode: b.ssaCode || e?.headers?.['ssa-code'] || null,
      },
    });
  }
});
process.send({ ready: true, platform: process.env.platform === 'lite' ? 'lite' : 'standard', appid, clientver });
