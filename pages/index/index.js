/**
 * 城市列表页
 * 功能：热门城市、按省份分类、搜索
 */
const { getHotCities, getCityGroups, searchCities } = require('../../data/cities');

Page({
  data: {
    keyword: '',
    hotCities: [],
    cityGroups: [],
    searchResults: [],
    showSearch: false,
    scrollTop: 0
  },

  onLoad() {
    const hotCities = getHotCities();
    const groupsObj = getCityGroups();
    const cityGroups = Object.keys(groupsObj).sort().map(province => ({
      province,
      cities: groupsObj[province]
    }));
    this.setData({ hotCities, cityGroups });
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
    const { id, name } = e.currentTarget.dataset;
    wx.navigateTo({ url: `/pages/metro/metro?id=${id}&name=${name}` });
  },

  onShareAppMessage() {
    return { title: '全国43城地铁线路图', path: '/pages/index/index' };
  }
});