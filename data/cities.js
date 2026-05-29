/** 预览图所在资源分包（单分包 ≤2MB，拆为 A/B/C） */
const PREVIEW_PKG = {
  dalian: 'packageMetroAssetsA',
  guangzhou: 'packageMetroAssetsA',
  kunming: 'packageMetroAssetsA',
  dongguan: 'packageMetroAssetsA',
  ningbo: 'packageMetroAssetsA',
  shanghai: 'packageMetroAssetsA',
  changsha: 'packageMetroAssetsA',
  taizhou: 'packageMetroAssetsA',
  chongqing: 'packageMetroAssetsA',
  hangzhou: 'packageMetroAssetsA',
  foshan: 'packageMetroAssetsA',
  shaoxing: 'packageMetroAssetsB',
  chengdu: 'packageMetroAssetsB',
  shenzhen: 'packageMetroAssetsB',
  qingdao: 'packageMetroAssetsB',
  nanjing: 'packageMetroAssetsB',
  lanzhou: 'packageMetroAssetsB',
  fuzhou: 'packageMetroAssetsB',
  changzhou: 'packageMetroAssetsB',
  jinan: 'packageMetroAssetsB',
  beijing: 'packageMetroAssetsB',
  taiyuan: 'packageMetroAssetsB',
  urumqi: 'packageMetroAssetsB',
  wenzhou: 'packageMetroAssetsC',
  nanchang: 'packageMetroAssetsC',
  hefei: 'packageMetroAssetsC',
  jiaxing: 'packageMetroAssetsC',
  zhuhai: 'packageMetroAssetsC',
  xiamen: 'packageMetroAssetsC',
  tianjin: 'packageMetroAssetsC',
  hohhot: 'packageMetroAssetsC',
  xuzhou: 'packageMetroAssetsC',
  nanning: 'packageMetroAssetsC',
  guiyang: 'packageMetroAssetsC',
  shijiazhuang: 'packageMetroAssetsC',
  zhengzhou: 'packageMetroAssetsC',
  wuxi: 'packageMetroAssetsC',
  xian: 'packageMetroAssetsC',
  shenyang: 'packageMetroAssetsC',
  wuhan: 'packageMetroAssetsC',
  suzhou: 'packageMetroAssetsC',
  changchun: 'packageMetroAssetsC'
};

/** 文件名与城市 id 不一致时的映射 */
const PREVIEW_FILE_OVERRIDES = {
  urumqi: 'wulumuqi.jpg',
  hohhot: 'huhehaote.jpg',
  xuzhou: 'xuzhou.jpg',
  jiaxing: 'jiaxing.jpeg',
  shaoxing: 'shaoxing.jpg'
};

const buildPreviewImage = (city) => {
  if (city.previewImage) return city.previewImage;
  const pkg = PREVIEW_PKG[city.id] || 'packageMetroAssetsA';
  const file = PREVIEW_FILE_OVERRIDES[city.id] || `${city.id}.jpg`;
  return `/${pkg}/static/img/${file}`;
};

const withPreviewImage = (city) => ({
  ...city,
  previewImage: buildPreviewImage(city)
});

const cityList = [
  // ========== 热门城市（10个） ==========
  { id: 'beijing', name: '北京', province: '北京市', hot: true, lineCount: 27, color: '#c23a3a' },
  { id: 'shanghai', name: '上海', province: '上海市', hot: true, lineCount: 20, color: '#e4002b' },
  { id: 'guangzhou', name: '广州', province: '广东省', hot: true, lineCount: 18, color: '#ffd100' },
  { id: 'shenzhen', name: '深圳', province: '广东省', hot: true, lineCount: 17, color: '#00b050' },
  { id: 'chengdu', name: '成都', province: '四川省', hot: true, lineCount: 13, color: '#005bac' },
  { id: 'wuhan', name: '武汉', province: '湖北省', hot: true, lineCount: 12, color: '#009b6b' },
  { id: 'nanjing', name: '南京', province: '江苏省', hot: true, lineCount: 13, color: '#e3002b' },
  { id: 'hangzhou', name: '杭州', province: '浙江省', hot: true, lineCount: 12, color: '#009944' },
  { id: 'chongqing', name: '重庆', province: '重庆市', hot: true, lineCount: 12, color: '#e60039' },
  { id: 'tianjin', name: '天津', province: '天津市', hot: true, lineCount: 9, color: '#c23a3a' },

  // ========== 其他城市（33个，按省份排序） ==========
  { id: 'shijiazhuang', name: '石家庄', province: '河北省', hot: false, lineCount: 3, color: '#e60039' },
  { id: 'shenyang', name: '沈阳', province: '辽宁省', hot: false, lineCount: 5, color: '#e60039' },
  { id: 'dalian', name: '大连', province: '辽宁省', hot: false, lineCount: 5, color: '#005bac' },
  { id: 'changchun', name: '长春', province: '吉林省', hot: false, lineCount: 5, color: '#009944' },
  { id: 'suzhou', name: '苏州', province: '江苏省', hot: false, lineCount: 5, color: '#005bac' },
  { id: 'wuxi', name: '无锡', province: '江苏省', hot: false, lineCount: 4, color: '#e60039' },
  { id: 'xuzhou', name: '徐州', province: '江苏省', hot: false, lineCount: 3, color: '#4a7cc9' },
  { id: 'changzhou', name: '常州', province: '江苏省', hot: false, lineCount: 2, color: '#e3002b' },
  { id: 'ningbo', name: '宁波', province: '浙江省', hot: false, lineCount: 5, color: '#005bac' },
  { id: 'wenzhou', name: '温州', province: '浙江省', hot: false, lineCount: 1, color: '#0060a9' },
  { id: 'jiaxing', name: '嘉兴', province: '浙江省', hot: false, lineCount: 1, color: '#e3002b' },
  { id: 'shaoxing', name: '绍兴', province: '浙江省', hot: false, lineCount: 1, color: '#005bac' },
  { id: 'taizhou', name: '台州', province: '浙江省', hot: false, lineCount: 1, color: '#0060a9' },
  { id: 'hefei', name: '合肥', province: '安徽省', hot: false, lineCount: 5, color: '#e60039' },
  { id: 'fuzhou', name: '福州', province: '福建省', hot: false, lineCount: 4, color: '#005bac' },
  { id: 'xiamen', name: '厦门', province: '福建省', hot: false, lineCount: 3, color: '#e60039' },
  { id: 'nanchang', name: '南昌', province: '江西省', hot: false, lineCount: 4, color: '#e3002b' },
  { id: 'jinan', name: '济南', province: '山东省', hot: false, lineCount: 3, color: '#4a7cc9' },
  { id: 'qingdao', name: '青岛', province: '山东省', hot: false, lineCount: 6, color: '#005bac' },
  { id: 'zhengzhou', name: '郑州', province: '河南省', hot: false, lineCount: 7, color: '#e60039' },
  { id: 'changsha', name: '长沙', province: '湖南省', hot: false, lineCount: 6, color: '#e3002b' },
  { id: 'foshan', name: '佛山', province: '广东省', hot: false, lineCount: 2, color: '#009b6b' },
  { id: 'dongguan', name: '东莞', province: '广东省', hot: false, lineCount: 1, color: '#e60039' },
  { id: 'zhuhai', name: '珠海', province: '广东省', hot: false, lineCount: 1, color: '#005bac' },
  { id: 'nanning', name: '南宁', province: '广西壮族自治区', hot: false, lineCount: 5, color: '#009b6b' },
  { id: 'guiyang', name: '贵阳', province: '贵州省', hot: false, lineCount: 3, color: '#005bac' },
  { id: 'kunming', name: '昆明', province: '云南省', hot: false, lineCount: 6, color: '#009b6b' },
  { id: 'xian', name: '西安', province: '陕西省', hot: false, lineCount: 8, color: '#e60039' },
  { id: 'taiyuan', name: '太原', province: '山西省', hot: false, lineCount: 2, color: '#e60039' },
  { id: 'lanzhou', name: '兰州', province: '甘肃省', hot: false, lineCount: 2, color: '#005bac' },
  { id: 'hohhot', name: '呼和浩特', province: '内蒙古自治区', hot: false, lineCount: 2, color: '#009b6b' },
  { id: 'urumqi', name: '乌鲁木齐', province: '新疆维吾尔自治区', hot: false, lineCount: 1, color: '#e60039' }
].map(withPreviewImage);

const getHotCities = () => cityList.filter(c => c.hot);

const getCityGroups = () => {
  const groups = {};
  cityList.forEach(city => {
    if (!groups[city.province]) groups[city.province] = [];
    groups[city.province].push(city);
  });
  return groups;
};

const searchCities = (keyword) => {
  if (!keyword) return [];
  const kw = keyword.toLowerCase();
  return cityList.filter(c =>
    c.name.includes(keyword) || c.id.includes(kw) || c.province.includes(keyword)
  );
};

const getCityById = (id) => cityList.find(c => c.id === id) || null;

module.exports = { cityList, getHotCities, getCityGroups, searchCities, getCityById };
