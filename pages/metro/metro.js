/**
 * 地铁图页
 * 功能：多线路展示、双指缩放、拖动、站点搜索
 */
const { getMetroData, searchStations } = require('../../data/metroData');

Page({
  data: {
    cityId: '',
    cityName: '',
    lines: [],
    activeLineIndex: 0,
    activeLine: null,
    keyword: '',
    searchResults: [],
    showSearch: false,
    canvasWidth: 0,
    canvasHeight: 0,
    scale: 1,
    stationCount: 0,
    showAllLines: true
  },

  ctx: null,
  canvas: null,
  touching: false,
  lastTouchX: 0,
  lastTouchY: 0,
  lastTouchDistance: 0,
  offsetX: 0,
  offsetY: 0,
  scale: 1,

  onLoad(options) {
    const { id, name } = options;
    wx.setNavigationBarTitle({ title: name + '地铁图' });
    this.setData({ cityId: id, cityName: name });
    this.loadMetroData(id);
  },

  onReady() {
    this.initCanvas();
  },

  loadMetroData(cityId) {
    const metroData = getMetroData(cityId);
    if (!metroData || !metroData.lines.length) {
      wx.showToast({ title: '暂无该城市地铁数据', icon: 'none' });
      return;
    }
    const lines = metroData.lines;
    let stationCount = 0;
    lines.forEach(l => stationCount += l.stations.length);
    this.setData({
      lines,
      activeLine: lines[0],
      activeLineIndex: 0,
      stationCount
    });
    setTimeout(() => this.drawMetroMap(), 200);
  },

  initCanvas() {
    const query = wx.createSelectorQuery();
    query.select('#metroCanvas').fields({ node: true, size: true }).exec(res => {
      if (!res[0]) return;
      const canvas = res[0].node;
      const ctx = canvas.getContext('2d');
      const dpr = wx.getSystemInfoSync().pixelRatio;
      canvas.width = res[0].width * dpr;
      canvas.height = res[0].height * dpr;
      ctx.scale(dpr, dpr);
      this.ctx = ctx;
      this.canvas = canvas;
      this.setData({
        canvasWidth: res[0].width,
        canvasHeight: res[0].height
      });
      this.drawMetroMap();
    });
  },

  drawMetroMap() {
    if (!this.ctx) return;
    const { canvasWidth, canvasHeight, lines, showAllLines, activeLine } = this.data;
    const ctx = this.ctx;

    ctx.clearRect(0, 0, canvasWidth, canvasHeight);
    ctx.save();
    ctx.translate(this.offsetX + canvasWidth / 2, this.offsetY + canvasHeight / 2);
    ctx.scale(this.scale, this.scale);

    // 收集要绘制的线路
    const linesToDraw = showAllLines ? lines : (activeLine ? [activeLine] : []);
    if (!linesToDraw.length) { ctx.restore(); return; }

    // 计算所有站点边界
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    linesToDraw.forEach(line => {
      line.stations.forEach(s => {
        minX = Math.min(minX, s.x); minY = Math.min(minY, s.y);
        maxX = Math.max(maxX, s.x); maxY = Math.max(maxY, s.y);
      });
    });

    const padding = 80;
    const contentW = (maxX - minX) || 1;
    const contentH = (maxY - minY) || 1;
    const fitScale = Math.min((canvasWidth - padding * 2) / contentW, (canvasHeight - padding * 2) / contentH, 1.5);
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    ctx.translate(-centerX * fitScale, -centerY * fitScale);
    ctx.scale(fitScale, fitScale);

    // 绘制线路
    linesToDraw.forEach(line => this.drawLine(ctx, line));
    // 绘制站点
    linesToDraw.forEach(line => this.drawStations(ctx, line, !showAllLines));

    ctx.restore();
  },

  drawLine(ctx, line) {
    const stations = line.stations;
    if (stations.length < 2) return;
    ctx.beginPath();
    ctx.strokeStyle = line.color;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.moveTo(stations[0].x, stations[0].y);
    for (let i = 1; i < stations.length; i++) {
      ctx.lineTo(stations[i].x, stations[i].y);
    }
    ctx.stroke();
  },

  drawStations(ctx, line, showLabels) {
    line.stations.forEach((station, idx) => {
      const { x, y } = station;
      const isTerminal = idx === 0 || idx === line.stations.length - 1;
      const r = isTerminal ? 7 : 4;

      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = '#fff';
      ctx.fill();
      ctx.strokeStyle = line.color;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      if (showLabels) {
        ctx.save();
        ctx.fillStyle = '#333';
        ctx.font = '11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(station.name, x, y - r - 3);
        ctx.restore();
      }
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
      this.drawMetroMap();
    } else if (e.touches.length === 2) {
      const dist = this.getTouchDistance(e.touches);
      this.scale *= dist / this.lastTouchDistance;
      this.scale = Math.max(0.3, Math.min(this.scale, 5));
      this.lastTouchDistance = dist;
      this.setData({ scale: Math.round(this.scale * 100) });
      this.drawMetroMap();
    }
  },

  onTouchEnd() { this.touching = false; },

  getTouchDistance(touches) {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.sqrt(dx * dx + dy * dy);
  },

  onLineSelect(e) {
    const idx = e.currentTarget.dataset.index;
    const line = this.data.lines[idx];
    this.setData({
      activeLine: line,
      activeLineIndex: idx,
      showAllLines: false
    });
    this.resetView();
  },

  onShowAll() {
    this.setData({ showAllLines: true });
    this.resetView();
  },

  onSearchInput(e) {
    const keyword = e.detail.value;
    this.setData({ keyword });
    if (keyword) {
      const searchResults = searchStations(this.data.cityId, keyword);
      this.setData({ searchResults, showSearch: true });
    } else {
      this.setData({ showSearch: false });
    }
  },

  onClearSearch() {
    this.setData({ keyword: '', showSearch: false, searchResults: [] });
  },

  resetView() {
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.setData({ scale: 100 });
    this.drawMetroMap();
  },

  onZoomIn() {
    this.scale = Math.min(this.scale * 1.3, 5);
    this.setData({ scale: Math.round(this.scale * 100) });
    this.drawMetroMap();
  },

  onZoomOut() {
    this.scale = Math.max(this.scale / 1.3, 0.3);
    this.setData({ scale: Math.round(this.scale * 100) });
    this.drawMetroMap();
  },

  onResetView() { this.resetView(); },

  onShareAppMessage() {
    return {
      title: this.data.cityName + '地铁线路图',
      path: `/pages/metro/metro?id=${this.data.cityId}&name=${this.data.cityName}`
    };
  }
});