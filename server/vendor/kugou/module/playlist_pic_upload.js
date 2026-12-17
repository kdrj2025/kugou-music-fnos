// Upload an image buffer for a custom playlist cover.
// Local filesystem paths are deliberately not accepted: this endpoint forwards
// the supplied bytes to a third-party image host.
const axios = require('axios');
const { cryptoMd5 } = require('../util/crypto');
const { resolveProxy } = require('../util/runtime');

function result(status, message) {
  return { status, body: { status: 0, msg: message } };
}

function imageFormat(buffer) {
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpg';
  if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  if (buffer.length >= 6 && /^GIF8[79]a$/.test(buffer.toString('ascii', 0, 6))) return 'gif';
  return '';
}

module.exports = async (params) => {
  const image = params?.data;
  if (!Buffer.isBuffer(image) || image.length === 0) return result(400, '请直接上传图片数据');
  if (image.length > 10 * 1024 * 1024) return result(413, '图片不能超过 10 MB');

  const detected = imageFormat(image);
  if (!detected) return result(415, '图片格式无效，请使用 JPG、PNG、WEBP 或 GIF');
  const hasExtension = params?.extendName !== undefined && params?.extendName !== null && String(params.extendName).trim() !== '';
  const extension = hasExtension ? String(params.extendName).toLowerCase().replace(/^\./, '') : detected;
  const normalizedExtension = extension === 'jpeg' ? 'jpg' : extension;
  if (hasExtension && normalizedExtension !== detected) return result(415, '图片扩展名与实际格式不一致');

  const type = String(params?.type || 'custom');
  if (!/^[a-z0-9_-]{1,32}$/i.test(type)) return result(400, '图片类型无效');

  const date = new Date();
  const dateStr = String(date.getFullYear()) + String(date.getMonth() + 1).padStart(2, '0') +
    String(date.getDate()).padStart(2, '0');
  const queryParams = {
    type,
    extendName: '.' + normalizedExtension,
    md5: params?.md5 || cryptoMd5(dateStr + 'hewry678WEK23D'),
    jsonResponse: 1,
  };
  const requestOptions = {
    method: 'post',
    baseURL: 'http://imgphp.kugou.com/imageupload',
    url: '/stream.php',
    params: queryParams,
    data: image,
    headers: { 'Content-Type': 'application/octet-stream' },
    timeout: 30000,
  };
  const proxyConfig = resolveProxy();
  if (proxyConfig) requestOptions.proxy = proxyConfig;

  try {
    const response = await axios(requestOptions);
    const body = typeof response.data === 'string' ? JSON.parse(response.data) : response.data;
    if (body?.IsSuccess) return { status: 200, body: { status: 1, FileName: body.FileName } };
    return result(502, body?.Message || '图片上传失败');
  } catch {
    return result(502, '图片上传服务暂不可用，请稍后重试');
  }
};
