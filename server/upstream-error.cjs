'use strict';
/**
 * 把上游抛出的错误压成一条可读文案。
 *
 * `util/request` 失败时 reject 的是 `{ status, body }`，而 `body.msg` 可能是：
 * - 上游原样返回的字符串；
 * - 上游返回的对象，例如 `{ message: 'sign error' }`；
 * - 网络异常时的 Error 实例。
 * 之前只认字符串，后两种都会退化成「上游接口请求失败」，把最有用的一句丢掉。
 */
function describeUpstreamError(error) {
  const body = error?.body || {};
  const detail = body.msg ?? body.message ?? error?.message;
  const text =
    typeof detail === 'string'
      ? detail
      : typeof detail?.message === 'string'
        ? detail.message
        : typeof error?.message === 'string'
          ? error.message
          : '';
  // 只取上游自己给的码，别把我们内部的 502 当成业务错误码塞进提示
  const code = body.error_code ?? body.status;
  const suffix = code !== undefined && code !== 0 ? `（${code}）` : '';
  return `${text || '上游接口请求失败'}${suffix}`.slice(0, 180);
}
module.exports = { describeUpstreamError };
