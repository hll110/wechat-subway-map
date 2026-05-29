/**
 * 地铁线路图矢量渲染引擎（Canvas 2D）
 * 支持：线路描边、换乘站、终点站、站点标注、高亮、入场动画
 */

const TRANSFER_THRESHOLD = 24;
const LABEL_MIN_SCALE = 0.55;

/**
 * 检测换乘站（同名或坐标接近）
 */
function buildTransferMap(lines) {
  const map = {};
  const nameGroups = {};
  const all = [];

  lines.forEach((line) => {
    line.stations.forEach((station) => {
      all.push({
        name: station.name,
        x: station.x,
        y: station.y,
        lineId: line.id,
        lineColor: line.color
      });
      if (!nameGroups[station.name]) nameGroups[station.name] = [];
      nameGroups[station.name].push({
        x: station.x,
        y: station.y,
        lineId: line.id,
        lineColor: line.color
      });
    });
  });

  Object.keys(nameGroups).forEach((name) => {
    const group = nameGroups[name];
    if (group.length < 2) return;
    const avgX = group.reduce((s, g) => s + g.x, 0) / group.length;
    const avgY = group.reduce((s, g) => s + g.y, 0) / group.length;
    const key = `${Math.round(avgX)}_${Math.round(avgY)}_${name}`;
    map[key] = { x: avgX, y: avgY, name, lines: [] };
    group.forEach((g) => {
      if (!map[key].lines.find((l) => l.lineId === g.lineId)) {
        map[key].lines.push({ lineId: g.lineId, lineColor: g.lineColor });
      }
    });
  });

  const buckets = {};
  all.forEach((s) => {
    const bx = Math.floor(s.x / TRANSFER_THRESHOLD);
    const by = Math.floor(s.y / TRANSFER_THRESHOLD);
    const bkey = `${bx}_${by}`;
    if (!buckets[bkey]) buckets[bkey] = [];
    buckets[bkey].push(s);
  });

  Object.keys(buckets).forEach((bkey) => {
    const group = buckets[bkey];
    for (let i = 0; i < group.length; i++) {
      for (let j = i + 1; j < group.length; j++) {
        const a = group[i];
        const b = group[j];
        if (a.name === b.name) continue;
        if (
          Math.abs(a.x - b.x) < TRANSFER_THRESHOLD &&
          Math.abs(a.y - b.y) < TRANSFER_THRESHOLD
        ) {
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2;
          const key = `${Math.round(mx)}_${Math.round(my)}_${a.name}`;
          if (!map[key]) {
            map[key] = { x: mx, y: my, name: a.name, lines: [] };
          }
          [a, b].forEach((s) => {
            if (!map[key].lines.find((l) => l.lineId === s.lineId)) {
              map[key].lines.push({ lineId: s.lineId, lineColor: s.lineColor });
            }
          });
        }
      }
    }
  });

  return map;
}

function getTransferKey(station) {
  return `${Math.round(station.x)}_${Math.round(station.y)}_${station.name}`;
}

function isTransfer(station, transferMap) {
  const entry = transferMap[getTransferKey(station)];
  return entry && entry.lines.length > 1;
}

function getBounds(lines) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  lines.forEach((line) => {
    line.stations.forEach((s) => {
      minX = Math.min(minX, s.x);
      minY = Math.min(minY, s.y);
      maxX = Math.max(maxX, s.x);
      maxY = Math.max(maxY, s.y);
    });
  });

  return { minX, minY, maxX, maxY };
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

class MetroRenderer {
  constructor(ctx) {
    this.ctx = ctx;
    this._transferCache = null;
    this._boundsCache = null;
    this._cacheKey = '';
    this._animProgress = 1;
    this._animating = false;
  }

  invalidateCache() {
    this._transferCache = null;
    this._boundsCache = null;
    this._cacheKey = '';
  }

  _getTransferMap(lines) {
    const key = lines.map((l) => l.id).join(',');
    if (this._cacheKey !== key || !this._transferCache) {
      this._transferCache = buildTransferMap(lines);
      this._boundsCache = getBounds(lines);
      this._cacheKey = key;
    }
    return this._transferCache;
  }

  _getBounds(lines) {
    if (!this._boundsCache) {
      this._boundsCache = getBounds(lines);
    }
    return this._boundsCache;
  }

  /**
   * 播放入场线路绘制动画
   */
  playEntryAnimation(duration = 900) {
    this._animProgress = 0;
    this._animating = true;
    const start = Date.now();
    const tick = () => {
      const elapsed = Date.now() - start;
      this._animProgress = Math.min(elapsed / duration, 1);
      if (this._animProgress < 1) {
        if (typeof requestAnimationFrame !== 'undefined') {
          requestAnimationFrame(tick);
        }
      } else {
        this._animating = false;
      }
    };
    if (typeof requestAnimationFrame !== 'undefined') {
      requestAnimationFrame(tick);
    } else {
      this._animProgress = 1;
    }
  }

  get animating() {
    return this._animating;
  }

  get animProgress() {
    return easeOutCubic(this._animProgress);
  }

  draw(params) {
    const {
      canvasWidth,
      canvasHeight,
      lines,
      showAllLines,
      activeLine,
      userScale,
      offsetX,
      offsetY,
      highlightStation,
      showLabels,
      animProgress
    } = params;

    const ctx = this.ctx;
    const linesToDraw = showAllLines ? lines : activeLine ? [activeLine] : [];

    if (!linesToDraw.length) return null;

    const transferMap = this._getTransferMap(linesToDraw);
    const bounds = this._getBounds(linesToDraw);
    const padding = 72;
    const contentW = bounds.maxX - bounds.minX || 1;
    const contentH = bounds.maxY - bounds.minY || 1;
    const fitScale = Math.min(
      (canvasWidth - padding * 2) / contentW,
      (canvasHeight - padding * 2) / contentH,
      1.8
    );
    const centerX = (bounds.minX + bounds.maxX) / 2;
    const centerY = (bounds.minY + bounds.maxY) / 2;
    const effectiveScale = fitScale * userScale;
    const progress =
      animProgress !== undefined ? animProgress : this.animProgress;
    const shouldShowLabels =
      showLabels !== false &&
      progress > 0.6 &&
      (userScale >= LABEL_MIN_SCALE || !showAllLines);

    ctx.clearRect(0, 0, canvasWidth, canvasHeight);
    ctx.save();
    ctx.translate(offsetX + canvasWidth / 2, offsetY + canvasHeight / 2);
    ctx.scale(userScale, userScale);
    ctx.translate(-centerX * fitScale, -centerY * fitScale);
    ctx.scale(fitScale, fitScale);

    if (!showAllLines) {
      this._drawGrid(ctx, bounds, progress);
    }
    linesToDraw.forEach((line, idx) => {
      const lineProgress = Math.min(
        1,
        Math.max(0, progress * linesToDraw.length - idx) /
          Math.max(linesToDraw.length * 0.35, 1)
      );
      this._drawLine(ctx, line, lineProgress);
    });

    if (progress > 0.45) {
      const stationAlpha = Math.min(1, (progress - 0.45) / 0.4);
      ctx.globalAlpha = stationAlpha;
      linesToDraw.forEach((line) =>
        this._drawStations(ctx, line, {
          transferMap,
          shouldShowLabels,
          highlightStation,
          showAllLines
        })
      );
      ctx.globalAlpha = 1;
    }

    if (highlightStation && progress > 0.5) {
      this._drawHighlight(ctx, highlightStation, effectiveScale);
    }

    ctx.restore();

    return { fitScale, transferMap, effectiveScale, progress };
  }

  _drawGrid(ctx, bounds, progress) {
    const pad = 120;
    const minX = bounds.minX - pad;
    const minY = bounds.minY - pad;
    const maxX = bounds.maxX + pad;
    const maxY = bounds.maxY + pad;
    const step = 80;

    ctx.save();
    ctx.globalAlpha = 0.06 * Math.min(progress * 2, 1);
    ctx.strokeStyle = 'rgba(15, 23, 42, 1)';
    ctx.lineWidth = 1;

    for (let x = Math.floor(minX / step) * step; x <= maxX; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, minY);
      ctx.lineTo(x, maxY);
      ctx.stroke();
    }
    for (let y = Math.floor(minY / step) * step; y <= maxY; y += step) {
      ctx.beginPath();
      ctx.moveTo(minX, y);
      ctx.lineTo(maxX, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  _pathLength(stations) {
    let len = 0;
    for (let i = 1; i < stations.length; i++) {
      const dx = stations[i].x - stations[i - 1].x;
      const dy = stations[i].y - stations[i - 1].y;
      len += Math.sqrt(dx * dx + dy * dy);
    }
    return len;
  }

  _drawLine(ctx, line, progress = 1) {
    const stations = line.stations;
    if (stations.length < 2) return;

    const totalLen = this._pathLength(stations);
    const drawLen = totalLen * progress;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const strokeSegment = (color, width) => {
      ctx.beginPath();
      ctx.moveTo(stations[0].x, stations[0].y);
      let consumed = 0;
      for (let i = 1; i < stations.length; i++) {
        const dx = stations[i].x - stations[i - 1].x;
        const dy = stations[i].y - stations[i - 1].y;
        const segLen = Math.sqrt(dx * dx + dy * dy);
        if (consumed + segLen <= drawLen) {
          ctx.lineTo(stations[i].x, stations[i].y);
          consumed += segLen;
        } else {
          const remain = drawLen - consumed;
          const ratio = remain / segLen;
          ctx.lineTo(
            stations[i - 1].x + dx * ratio,
            stations[i - 1].y + dy * ratio
          );
          break;
        }
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    };

    strokeSegment('#ffffff', 10);
    strokeSegment(line.color, 6);

    if (progress > 0.85) {
      this._drawLineBadge(ctx, line, stations[0], (progress - 0.85) / 0.15);
    }
  }

  _drawLineBadge(ctx, line, firstStation, alpha = 1) {
    const { x, y } = firstStation;
    const text = line.name.replace(/（.*?）/g, '').replace(/\(.*?\)/g, '');
    const short = text.length > 4 ? text.slice(0, 4) : text;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 10px sans-serif';
    const tw = ctx.measureText(short).width + 10;
    const th = 16;
    const bx = x - tw / 2;
    const by = y - 28;

    ctx.fillStyle = line.color;
    ctx.beginPath();
    const r = 4;
    ctx.moveTo(bx + r, by);
    ctx.lineTo(bx + tw - r, by);
    ctx.quadraticCurveTo(bx + tw, by, bx + tw, by + r);
    ctx.lineTo(bx + tw, by + th - r);
    ctx.quadraticCurveTo(bx + tw, by + th, bx + tw - r, by + th);
    ctx.lineTo(bx + r, by + th);
    ctx.quadraticCurveTo(bx, by + th, bx, by + th - r);
    ctx.lineTo(bx, by + r);
    ctx.quadraticCurveTo(bx, by, bx + r, by);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(short, x, by + th / 2);
    ctx.restore();
  }

  _drawStations(ctx, line, options) {
    const { transferMap, shouldShowLabels, highlightStation, showAllLines } =
      options;
    const stations = line.stations;

    stations.forEach((station, idx) => {
      const { x, y } = station;
      const transfer = isTransfer(station, transferMap);
      const isTerminal = idx === 0 || idx === stations.length - 1;
      const isHighlight =
        highlightStation && highlightStation.name === station.name;
      const r = transfer ? 8 : isTerminal ? 7 : 5;

      if (transfer) {
        ctx.beginPath();
        ctx.arc(x, y, r + 3, 0, Math.PI * 2);
        ctx.fillStyle = '#0F172A';
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = line.color;
      ctx.lineWidth = transfer ? 3 : 2.5;
      ctx.stroke();

      if (isHighlight) {
        ctx.beginPath();
        ctx.arc(x, y, r + 6, 0, Math.PI * 2);
        ctx.strokeStyle = '#0369A1';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      if (shouldShowLabels && (!showAllLines || isTerminal || transfer)) {
        ctx.save();
        ctx.fillStyle = isHighlight ? '#0369A1' : '#0F172A';
        ctx.font = isHighlight
          ? 'bold 12px sans-serif'
          : '11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(station.name, x, y - r - 4);
        ctx.restore();
      }
    });
  }

  _drawHighlight(ctx, station, scale) {
    const { x, y } = station;
    const radius = Math.max(16 / scale, 10);

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(3, 105, 161, 0.15)';
    ctx.fill();
    ctx.strokeStyle = '#0369A1';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }
}

module.exports = {
  MetroRenderer,
  buildTransferMap,
  getBounds
};
