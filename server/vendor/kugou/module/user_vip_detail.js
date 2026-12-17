module.exports = (params, useAxios) => {
  // Keep the existing Concept default for compatibility, but allow the standard
  // music account to query its own business line through the same VIP endpoint.
  const busiType = ['concept', 'music'].includes(String(params?.busi_type || '').toLowerCase())
    ? String(params.busi_type).toLowerCase()
    : 'concept';
  return useAxios({
    baseURL: 'https://kugouvip.kugou.com',
    url: '/v1/get_union_vip',
    method: 'GET',
    params: { busi_type: busiType },
    encryptType: 'android',
    cookie: params?.cookie || {},
  });
};
