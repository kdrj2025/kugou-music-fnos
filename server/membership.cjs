'use strict';
function normalizeMembership(platform, profile, detail) {
  const unknown = { available: false, active: null, type: '未知', expires: '', products: [], message: '当前接口未返回可确认的会员状态' };
  if (platform === 'lite') {
    // Top-level is_vip describes main-app music membership. Only busi_vip.concept describes Concept Edition.
    if (!detail || !Array.isArray(detail.busi_vip)) return unknown;
    const products = detail.busi_vip
      .filter((x) => String(x?.busi_type).toLowerCase() === 'concept')
      .map((x) => ({
        code: x.product_type || '',
        type: x.product_type === 'svip' ? '超级 VIP' : x.product_type === 'tvip' ? '会员权益（tvip）' : '会员权益',
        active: Number(x.is_vip) === 1,
        paid: Number(x.is_paid_vip) === 1,
        expires: x.vip_end_time || '',
        paidExpires: x.paid_vip_expire_time || '',
      }));
    // 请求已按 busi_type=concept 过滤：空列表表示账号确实没有概念版业务记录，属于确定的非会员。
    // 但若列表里有记录却一条 concept 都没有，说明上游忽略了过滤参数，此时结构可疑，仍按未知处理。
    if (!products.length) {
      if (detail.busi_vip.length) return unknown;
      return {
        available: true,
        active: false,
        type: '普通用户',
        expires: '',
        products: [],
        message: '当前账号没有概念版会员记录',
        source: '概念版专属会员业务',
      };
    }
    const active = products.filter((x) => x.active),
      primary =
        active.find((x) => x.code === 'svip') || active.find((x) => x.paid) || active[0] || products.find((x) => x.code === 'svip') || products[0];
    return {
      available: true,
      active: active.length > 0,
      type: primary.type,
      expires: primary.expires,
      products,
      message: active.length ? '概念版会员有效' : '当前无有效概念版会员',
      source: '概念版专属会员业务',
    };
  }
  const flag = profile?.is_vip ?? profile?.vip_valid;
  const type = Number(profile?.vip_type ?? NaN);
  if (flag === undefined && !Number.isFinite(type)) return unknown;
  const active = flag === undefined ? type > 0 : Number(flag) === 1;
  const rows = Array.isArray(detail?.busi_vip)
    ? detail.busi_vip
    : Array.isArray(detail?.products)
      ? detail.products
      : [];
  const taggedMusic = rows.filter((x) => String(x?.busi_type || '').toLowerCase() === 'music');
  // The standard request is explicitly filtered to busi_type=music. Some
  // responses omit the repeated business tag from their package rows; accept
  // untagged rows only when none of the rows names a different business.
  const untagged = rows.length && rows.every((x) => !x?.busi_type) ? rows : [];
  const musicProducts = taggedMusic.length ? taggedMusic : untagged;
  const primary = musicProducts.find((x) => Number(x?.is_vip) === 1) || musicProducts[0] || {};
  // 根级 vip_end_time 汇总的是账号下所有业务（含概念版）的到期时间，只有明细里一条记录都没有时
  // 才可当作标准版到期时间；有记录但都不是 music（例如只回了 concept 行）说明结构可疑，不采信根级。
  // 与 lite 分支「有记录却一条本业务都没有 = 未知」的约定保持一致。
  const rootExpires = rows.length ? '' : detail?.vip_end_time || detail?.m_end_time || detail?.y_end_time || '';
  return {
    available: true,
    active,
    type: active ? (type ? `酷狗会员（类型 ${type}）` : '酷狗会员') : '普通用户',
    expires:
      primary.vip_end_time ||
      primary.paid_vip_expire_time ||
      primary.m_end_time ||
      primary.y_end_time ||
      rootExpires ||
      profile.vip_end_time ||
      profile.m_end_time ||
      '',
    products: [],
    message: active ? '酷狗音乐会员有效' : '当前无有效酷狗音乐会员',
    source: detail ? '标准版音乐会员明细与用户资料' : '酷狗音乐用户资料',
  };
}
module.exports = { normalizeMembership };
