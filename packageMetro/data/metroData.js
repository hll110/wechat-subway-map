/**
 * 地铁线路数据入口（按需懒加载）
 * 各城市矢量数据位于 data/cities/<城市id>/metro.js，更新对应文件即可替换
 */

const cityLoaders = {
  beijing: () => require('./cities/beijing/metro'),
  changchun: () => require('./cities/changchun/metro'),
  changsha: () => require('./cities/changsha/metro'),
  changzhou: () => require('./cities/changzhou/metro'),
  chengdu: () => require('./cities/chengdu/metro'),
  chongqing: () => require('./cities/chongqing/metro'),
  dalian: () => require('./cities/dalian/metro'),
  dongguan: () => require('./cities/dongguan/metro'),
  foshan: () => require('./cities/foshan/metro'),
  fuzhou: () => require('./cities/fuzhou/metro'),
  guangzhou: () => require('./cities/guangzhou/metro'),
  guiyang: () => require('./cities/guiyang/metro'),
  hangzhou: () => require('./cities/hangzhou/metro'),
  hefei: () => require('./cities/hefei/metro'),
  hohhot: () => require('./cities/hohhot/metro'),
  jiaxing: () => require('./cities/jiaxing/metro'),
  jinan: () => require('./cities/jinan/metro'),
  kunming: () => require('./cities/kunming/metro'),
  lanzhou: () => require('./cities/lanzhou/metro'),
  nanchang: () => require('./cities/nanchang/metro'),
  nanjing: () => require('./cities/nanjing/metro'),
  nanning: () => require('./cities/nanning/metro'),
  ningbo: () => require('./cities/ningbo/metro'),
  qingdao: () => require('./cities/qingdao/metro'),
  shanghai: () => require('./cities/shanghai/metro'),
  shaoxing: () => require('./cities/shaoxing/metro'),
  shenyang: () => require('./cities/shenyang/metro'),
  shenzhen: () => require('./cities/shenzhen/metro'),
  shijiazhuang: () => require('./cities/shijiazhuang/metro'),
  suzhou: () => require('./cities/suzhou/metro'),
  taiyuan: () => require('./cities/taiyuan/metro'),
  taizhou: () => require('./cities/taizhou/metro'),
  tianjin: () => require('./cities/tianjin/metro'),
  urumqi: () => require('./cities/urumqi/metro'),
  wenzhou: () => require('./cities/wenzhou/metro'),
  wuhan: () => require('./cities/wuhan/metro'),
  wuxi: () => require('./cities/wuxi/metro'),
  xiamen: () => require('./cities/xiamen/metro'),
  xian: () => require('./cities/xian/metro'),
  xuzhou: () => require('./cities/xuzhou/metro'),
  zhengzhou: () => require('./cities/zhengzhou/metro'),
  zhuhai: () => require('./cities/zhuhai/metro')
};

const _cache = {};

/**
 * 获取城市地铁数据（首次访问时才加载该城市文件）
 * @param {string} cityId - 城市ID
 * @returns {Object|null} 地铁数据
 */
const getMetroData = (cityId) => {
  const load = cityLoaders[cityId];
  if (!load) return null;
  if (!_cache[cityId]) {
    _cache[cityId] = load();
  }
  return _cache[cityId];
};

/**
 * 预加载城市数据（列表页点击时调用，加速地铁页打开）
 * @param {string} cityId - 城市ID
 */
const preloadMetroData = (cityId) => {
  getMetroData(cityId);
};

/**
 * 获取线路列表
 * @param {string} cityId - 城市ID
 * @returns {Array} 线路列表
 */
const getLineList = (cityId) => {
  const data = getMetroData(cityId);
  return data ? data.lines : [];
};

/**
 * 搜索站点
 * @param {string} cityId - 城市ID
 * @param {string} keyword - 搜索关键词
 * @returns {Array} 匹配的站点列表
 */
const searchStations = (cityId, keyword) => {
  const data = getMetroData(cityId);
  if (!data || !keyword) return [];

  const results = [];
  data.lines.forEach((line) => {
    line.stations.forEach((station) => {
      if (station.name.includes(keyword)) {
        results.push({
          ...station,
          lineId: line.id,
          lineName: line.name,
          lineColor: line.color,
          uid: `${line.id}_${station.name}`
        });
      }
    });
  });
  return results;
};

/** @deprecated 请使用 getMetroData，避免一次性加载全部城市 */
const metroLines = new Proxy(
  {},
  {
    get(_, key) {
      return getMetroData(key);
    },
    ownKeys() {
      return Object.keys(cityLoaders);
    }
  }
);

module.exports = {
  metroLines,
  getMetroData,
  preloadMetroData,
  getLineList,
  searchStations
};
