/**
 * 城市列表页
 */
const { getHotCities, getCityGroups, searchCities } = require('../../data/cities');

Page({
  data: {
    keyword: '',
    hotCities: [],
    cityGroups: [],
    searchResults: [],
    showSearch: false
  },

  onLoad() {
    const hotCities = getHotCities().map((c) => ({
      ...c,
      abbr: c.name.length > 2 ? c.name.slice(0, 2) : c.name
    }));
    const groupsObj = getCityGroups();
    const cityGroups = Object.keys(groupsObj)
      .sort()
      .map((province) => ({
        province,
        cities: groupsObj[province]
      }));
    this.setData({ hotCities, cityGroups });
    this._preloadMetroPackage();
  },

  onShow() {
    this._preloadMetroPackage();
  },

  _preloadMetroPackage() {
    if (this._metroPkgReady || this._metroPkgLoading) return;
    this._metroPkgLoading = true;
    wx.loadSubPackage({
      name: 'metro',
      success: () => {
        this._metroPkgReady = true;
        this._metroPkgLoading = false;
      },
      fail: () => {
        this._metroPkgLoading = false;
      }
    });
  },

  _buildMetroUrl(id, name, preview) {
    let url = `/packageMetro/pages/metro/metro?id=${id}&name=${encodeURIComponent(name)}`;
    if (preview) {
      url += `&preview=${encodeURIComponent(preview)}`;
    }
    return url;
  },

  onCityTouchStart(e) {
    const { id, name, preview } = e.currentTarget.dataset;
    this._preloadMetroPackage();
    if (preview) {
      wx.getImageInfo({ src: preview, fail: () => {} });
    }
    if (typeof wx.preloadPage === 'function') {
      wx.preloadPage({ url: this._buildMetroUrl(id, name, preview) });
    }
  },

  onSearchInput(e) {
    const keyword = e.detail.value.trim();
    this.setData({ keyword });
    if (keyword) {
      this.setData({
        searchResults: searchCities(keyword),
        showSearch: true
      });
    } else {
      this.setData({ showSearch: false });
    }
  },

  onClearSearch() {
    this.setData({ keyword: '', showSearch: false, searchResults: [] });
  },

  onCityTap(e) {
    const { id, name, preview } = e.currentTarget.dataset;
    wx.navigateTo({ url: this._buildMetroUrl(id, name, preview) });
  },

  onShareAppMessage() {
    return { title: '全国43城地铁线路图', path: '/pages/index/index' };
  }
});
