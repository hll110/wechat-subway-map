/**
 * 地铁图页 - 矢量 Canvas 渲染、缩放拖动、站点搜索定位
 */
const { getMetroData, searchStations } = require('../../data/metroData');
const { getCityById } = require('../../../data/cities');

function getPixelRatio() {
  try {
    const info = wx.getWindowInfo();
    return info.pixelRatio || 2;
  } catch (e) {
    return 2;
  }
}

Page({
  data: {
    cityId: '',
    cityName: '',
    tabLines: [],
    lineCount: 0,
    activeLineIndex: 0,
    keyword: '',
    searchResults: [],
    showSearch: false,
    canvasWidth: 0,
    canvasHeight: 0,
    scale: 100,
    stationCount: 0,
    showAllLines: true,
    previewImage: '',
    hasPreview: false,
    viewMode: 'preview',
    mapDataReady: false,
    mapReady: false,
    previewScale: 1
  },

  ctx: null,
  canvas: null,
  metroRenderer: null,
  _metroLines: null,
  _activeLine: null,
  _highlightStation: null,
  _canvasWidth: 0,
  _canvasHeight: 0,
  _canvasIniting: false,
  touching: false,
  lastTouchX: 0,
  lastTouchY: 0,
  lastTouchDistance: 0,
  offsetX: 0,
  offsetY: 0,
  userScale: 1,
  drawPending: false,

  onLoad(options) {
    const { id, preview } = options;
    const name = options.name ? decodeURIComponent(options.name) : '';
    const city = getCityById(id);
    const previewImage =
      (preview && decodeURIComponent(preview)) ||
      (city && city.previewImage) ||
      '';
    const hasPreview = !!previewImage;
    const viewMode = hasPreview ? 'preview' : 'vector';

    Object.assign(this.data, {
      cityId: id,
      cityName: name,
      previewImage,
      hasPreview,
      viewMode
    });
    this.setData({
      cityId: id,
      cityName: name,
      previewImage,
      hasPreview,
      viewMode,
      lineCount: (city && city.lineCount) || 0
    });

    wx.setNavigationBarTitle({ title: name + '地铁图' });
  },

  onReady() {
    if (this.data.viewMode === 'preview') {
      wx.nextTick(() => {
        this._loadMetroData(this.data.cityId);
      });
      return;
    }
    this._loadMetroData(this.data.cityId, () => {
      this.setData({ mapDataReady: true }, () => {
        this._enterVectorMode();
      });
    });
  },

  onUnload() {
    this._destroyCanvas();
    this._metroLines = null;
    this._activeLine = null;
  },

  _destroyCanvas() {
    this.canvas = null;
    this.ctx = null;
    this.metroRenderer = null;
    this._canvasIniting = false;
  },

  _loadMetroData(cityId, callback) {
    const apply = () => {
      const metroData = getMetroData(cityId);
      if (!metroData || !metroData.lines || !metroData.lines.length) {
        wx.showToast({ title: '暂无该城市地铁数据', icon: 'none' });
        return;
      }
      const lines = metroData.lines;
      let stationCount = 0;
      lines.forEach((l) => (stationCount += l.stations.length));
      this._metroLines = lines;
      this._activeLine = lines[0];
      this._highlightStation = null;
      this.setData({
        tabLines: lines.map((l) => ({ id: l.id, name: l.name, color: l.color })),
        lineCount: lines.length,
        activeLineIndex: 0,
        stationCount,
        showAllLines: true
      });
      if (this.metroRenderer) {
        this.metroRenderer.invalidateCache();
      }
      if (callback) callback();
    };
    wx.nextTick(apply);
  },

  _measureCanvasWrap(callback, retry = 0, maxRetry = 20) {
    wx.nextTick(() => {
      this.createSelectorQuery()
        .select('.canvas-wrap')
        .boundingClientRect()
        .exec((res) => {
          const rect = res && res[0];
          if (!rect || !rect.width || !rect.height) {
            if (retry < maxRetry) {
              setTimeout(
                () => this._measureCanvasWrap(callback, retry + 1, maxRetry),
                80
              );
            }
            return;
          }
          this._canvasWidth = rect.width;
          this._canvasHeight = rect.height;
          this.setData(
            {
              canvasWidth: rect.width,
              canvasHeight: rect.height
            },
            callback
          );
        });
    });
  },

  _enterVectorMode() {
    if (!this._metroLines) {
      this._loadMetroData(this.data.cityId, () => this._enterVectorMode());
      return;
    }
    this._destroyCanvas();
    this.setData({ viewMode: 'vector', mapDataReady: true, mapReady: false }, () => {
      wx.nextTick(() => {
        this._measureCanvasWrap(() => {
          setTimeout(() => this._initCanvasAndDraw(), 50);
        });
      });
    });
  },

  _switchViewMode(mode) {
    if (mode === this.data.viewMode) return;

    if (mode === 'vector') {
      this._enterVectorMode();
    } else {
      this._destroyCanvas();
      this.setData({
        viewMode: 'preview',
        mapReady: false,
        showSearch: false,
        keyword: '',
        searchResults: []
      });
    }
  },

  _initCanvasAndDraw(retry = 0) {
    if (!this._metroLines || this.data.viewMode !== 'vector') return;
    if (this.canvas && this.metroRenderer) {
      this._drawAndReveal();
      return;
    }
    if (this._canvasIniting) return;
    this._canvasIniting = true;

    const query = this.createSelectorQuery();
    query.select('.vector-layer').boundingClientRect();
    query.select('#metroCanvas').fields({ node: true, size: true });
    query.exec((res) => {
      const layerRect = res && res[0];
      const canvasInfo = res && res[1];
      const w =
        (layerRect && layerRect.width) ||
        (canvasInfo && canvasInfo.width) ||
        this._canvasWidth ||
        this.data.canvasWidth;
      const h =
        (layerRect && layerRect.height) ||
        (canvasInfo && canvasInfo.height) ||
        this._canvasHeight ||
        this.data.canvasHeight;

      if (!canvasInfo || !canvasInfo.node || !w || !h) {
        this._canvasIniting = false;
        if (retry < 15) {
          setTimeout(() => this._initCanvasAndDraw(retry + 1), 100);
        }
        return;
      }

      const canvas = canvasInfo.node;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        this._canvasIniting = false;
        if (retry < 15) {
          setTimeout(() => this._initCanvasAndDraw(retry + 1), 100);
        }
        return;
      }

      const dpr = getPixelRatio();
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.scale(dpr, dpr);

      this.ctx = ctx;
      this.canvas = canvas;
      const { MetroRenderer } = require('../../utils/metroRenderer');
      this.metroRenderer = new MetroRenderer(ctx);
      this._canvasWidth = w;
      this._canvasHeight = h;
      this._canvasIniting = false;

      this.setData({
        canvasWidth: w,
        canvasHeight: h
      });
      this._drawAndReveal();
    });
  },

  _drawAndReveal() {
    if (!this.metroRenderer || !this._metroLines) return;
    const w = this._canvasWidth || this.data.canvasWidth;
    const h = this._canvasHeight || this.data.canvasHeight;
    if (!w || !h) return;

    this.metroRenderer.draw({
      canvasWidth: w,
      canvasHeight: h,
      lines: this._metroLines,
      showAllLines: this.data.showAllLines,
      activeLine: this._activeLine,
      userScale: this.userScale,
      offsetX: this.offsetX,
      offsetY: this.offsetY,
      highlightStation: this._highlightStation,
      animProgress: 1
    });
    this.setData({ mapReady: true });
  },

  onViewModeChange(e) {
    this._switchViewMode(e.currentTarget.dataset.mode);
  },

  onPreviewScale(e) {
    this.setData({ previewScale: e.detail.scale });
  },

  _scheduleDraw() {
    if (this.drawPending || !this.canvas) return;
    this.drawPending = true;
    this.canvas.requestAnimationFrame(() => {
      this.drawPending = false;
      this._drawAndReveal();
    });
  },

  onTouchStart(e) {
    if (e.touches.length === 1) {
      this.touching = true;
      this.lastTouchX = e.touches[0].clientX;
      this.lastTouchY = e.touches[0].clientY;
    } else if (e.touches.length === 2) {
      this.lastTouchDistance = this.getTouchDistance(e.touches);
    }
  },

  onTouchMove(e) {
    if (e.touches.length === 1 && this.touching) {
      this.offsetX += e.touches[0].clientX - this.lastTouchX;
      this.offsetY += e.touches[0].clientY - this.lastTouchY;
      this.lastTouchX = e.touches[0].clientX;
      this.lastTouchY = e.touches[0].clientY;
      this._scheduleDraw();
    } else if (e.touches.length === 2) {
      const dist = this.getTouchDistance(e.touches);
      this.userScale *= dist / this.lastTouchDistance;
      this.userScale = Math.max(0.3, Math.min(this.userScale, 5));
      this.lastTouchDistance = dist;
      this.setData({ scale: Math.round(this.userScale * 100) });
      this._scheduleDraw();
    }
  },

  onTouchEnd() {
    this.touching = false;
  },

  getTouchDistance(touches) {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.sqrt(dx * dx + dy * dy);
  },

  onLineSelect(e) {
    const idx = e.currentTarget.dataset.index;
    if (!this._metroLines) return;
    this._activeLine = this._metroLines[idx];
    this._highlightStation = null;
    this.setData({
      activeLineIndex: idx,
      showAllLines: false
    });
    if (this.metroRenderer) this.metroRenderer.invalidateCache();
    this.resetView();
  },

  onShowAll() {
    this._highlightStation = null;
    this.setData({ showAllLines: true });
    if (this.metroRenderer) this.metroRenderer.invalidateCache();
    this.resetView();
  },

  onSearchInput(e) {
    const keyword = e.detail.value.trim();
    if (keyword && this.data.viewMode === 'preview') {
      this._switchViewMode('vector');
    }
    this.setData({ keyword });
    if (!keyword) {
      this._highlightStation = null;
      this.setData({ showSearch: false });
      this._scheduleDraw();
      return;
    }
    if (!this._metroLines) {
      this._loadMetroData(this.data.cityId, () => this.onSearchInput(e));
      return;
    }
    const searchResults = searchStations(this.data.cityId, keyword);
    this.setData({ searchResults, showSearch: true });
  },

  onClearSearch() {
    this._highlightStation = null;
    this.setData({
      keyword: '',
      showSearch: false,
      searchResults: []
    });
    this._scheduleDraw();
  },

  onStationTap(e) {
    const { name, lineId } = e.currentTarget.dataset;
    if (!this._metroLines) return;
    const line = this._metroLines.find((l) => l.id === lineId);
    if (!line) return;
    const station = line.stations.find((s) => s.name === name);
    if (!station) return;

    const lineIndex = this._metroLines.findIndex((l) => l.id === lineId);
    this._activeLine = line;
    this._highlightStation = station;
    this.setData({
      showSearch: false,
      keyword: name,
      activeLineIndex: lineIndex,
      showAllLines: false
    });
    if (this.data.viewMode !== 'vector') {
      this._enterVectorMode();
    }
    setTimeout(() => {
      this.focusOnStation(station);
    }, 120);
  },

  focusOnStation(station) {
    this.userScale = 1.8;
    this.offsetX = -station.x * 0.15;
    this.offsetY = -station.y * 0.15;
    this.setData({ scale: Math.round(this.userScale * 100) });
    this._scheduleDraw();
  },

  resetView() {
    this.userScale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.setData({ scale: 100 });
    this._scheduleDraw();
  },

  onZoomIn() {
    this.userScale = Math.min(this.userScale * 1.3, 5);
    this.setData({ scale: Math.round(this.userScale * 100) });
    this._scheduleDraw();
  },

  onZoomOut() {
    this.userScale = Math.max(this.userScale / 1.3, 0.3);
    this.setData({ scale: Math.round(this.userScale * 100) });
    this._scheduleDraw();
  },

  onResetView() {
    this._highlightStation = null;
    this.resetView();
  },

  onShareAppMessage() {
    return {
      title: this.data.cityName + '地铁线路图',
      path: `/packageMetro/pages/metro/metro?id=${this.data.cityId}&name=${encodeURIComponent(this.data.cityName)}`
    };
  }
});
