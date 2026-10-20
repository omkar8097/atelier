/**
 * color-utils.js — 100% Offline Image Intelligence for Poshak
 * Provides k-means dominant color extraction, Sobel pattern detection,
 * and offline category / title / description auto-fill.
 */

(function () {

  // Convert RGB to HEX
  function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  }

  // Convert RGB to HSL
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h *= 60;
    }
    return { h, s, l };
  }

  // Squared Euclidean distance between two RGB triples
  function colorDistSq(c1, c2) {
    const dr = c1[0] - c2[0];
    const dg = c1[1] - c2[1];
    const db = c1[2] - c2[2];
    return dr * dr + dg * dg + db * db;
  }

  // Euclidean distance between two RGB triples
  function colorDist(c1, c2) {
    return Math.sqrt(colorDistSq(c1, c2));
  }

  /**
   * 1. Dominant Color Extraction via K-Means++
   */
  function extractDominantColors(canvas, opts = {}) {
    const k = opts.k || 3;
    const bgThreshold = opts.bgThreshold || 18;
    const bgThresholdSq = bgThreshold * bgThreshold;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    if (!w || !h) return [{ hex: '#5b6b8c', weight: 1, rgb: [91, 107, 140] }];

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;

    // --- Background Ring Exclusion ---
    let ringR = 0, ringG = 0, ringB = 0, ringCount = 0;
    const ringWidth = Math.min(6, Math.floor(Math.min(w, h) / 4));

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (x < ringWidth || x >= w - ringWidth || y < ringWidth || y >= h - ringWidth) {
          const idx = (y * w + x) * 4;
          if (data[idx + 3] > 128) {
            ringR += data[idx];
            ringG += data[idx + 1];
            ringB += data[idx + 2];
            ringCount++;
          }
        }
      }
    }

    const ringMean = ringCount > 0
      ? [ringR / ringCount, ringG / ringCount, ringB / ringCount]
      : [255, 255, 255];

    // Collect candidate pixels (sampling every 4th pixel for speed)
    const allPixels = [];
    const fgPixels = [];

    for (let i = 0; i < data.length; i += 16) {
      const a = data[i + 3];
      if (a < 128) continue;
      const rgb = [data[i], data[i + 1], data[i + 2]];
      allPixels.push(rgb);
      if (colorDistSq(rgb, ringMean) > bgThresholdSq) {
        fgPixels.push(rgb);
      }
    }

    // Fall back to all pixels if background exclusion removed > 70% of points
    const points = (fgPixels.length >= allPixels.length * 0.3 && fgPixels.length > 20)
      ? fgPixels
      : allPixels;

    if (points.length === 0) {
      return [{ hex: '#5b6b8c', weight: 1, rgb: [91, 107, 140] }];
    }

    // --- K-Means++ Initialization ---
    const centroids = [points[Math.floor(Math.random() * points.length)]];
    while (centroids.length < k && centroids.length < points.length) {
      const dists = points.map(p => {
        let minDistSq = Infinity;
        for (const c of centroids) {
          const dSq = colorDistSq(p, c);
          if (dSq < minDistSq) minDistSq = dSq;
        }
        return minDistSq;
      });

      const totalDist = dists.reduce((a, b) => a + b, 0);
      let rand = Math.random() * totalDist;
      let chosen = points[0];
      for (let i = 0; i < points.length; i++) {
        rand -= dists[i];
        if (rand <= 0) { chosen = points[i]; break; }
      }
      centroids.push(chosen);
    }

    // --- Lloyd's Algorithm Iterations ---
    let assignments = new Array(points.length).fill(0);
    const maxIter = 10;

    for (let iter = 0; iter < maxIter; iter++) {
      let moved = false;
      const sums = centroids.map(() => [0, 0, 0]);
      const counts = centroids.map(() => 0);

      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        let minDistSq = Infinity, bestC = 0;
        for (let c = 0; c < centroids.length; c++) {
          const dSq = colorDistSq(p, centroids[c]);
          if (dSq < minDistSq) { minDistSq = dSq; bestC = c; }
        }
        if (assignments[i] !== bestC) { assignments[i] = bestC; moved = true; }
        sums[bestC][0] += p[0];
        sums[bestC][1] += p[1];
        sums[bestC][2] += p[2];
        counts[bestC]++;
      }

      for (let c = 0; c < centroids.length; c++) {
        if (counts[c] > 0) {
          centroids[c] = [
            sums[c][0] / counts[c],
            sums[c][1] / counts[c],
            sums[c][2] / counts[c]
          ];
        }
      }

      if (!moved) break;
    }

    // --- Score & Rank Clusters ---
    const clusters = centroids.map((c, idx) => {
      const count = assignments.filter(a => a === idx).length;
      const hsl = rgbToHsl(c[0], c[1], c[2]);
      const saturationBoost = 1 + (hsl.s * 0.7);
      return {
        rgb: c.map(Math.round),
        hex: rgbToHex(c[0], c[1], c[2]),
        hsl,
        weight: count * saturationBoost
      };
    });

    clusters.sort((a, b) => b.weight - a.weight);
    return clusters;
  }

  /**
   * 2. Pattern Auto-Detection via Sobel Gradients & Periodicity
   */
  function detectPattern(canvas) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    if (!w || !h) return { pattern: 'Solid', confidence: 0.8 };

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;

    // Convert to grayscale grid
    const gray = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      const rowOffset = y * w;
      for (let x = 0; x < w; x++) {
        const idx = (rowOffset + x) * 4;
        gray[rowOffset + x] = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      }
    }

    // 3x3 Sobel gradients
    const rowGrads = new Float32Array(h);
    const colGrads = new Float32Array(w);
    let totalEdgeEnergy = 0;
    let edgeCount = 0;

    for (let y = 1; y < h - 1; y++) {
      const yPrev = (y - 1) * w;
      const yCurr = y * w;
      const yNext = (y + 1) * w;
      for (let x = 1; x < w - 1; x++) {
        const gx = (gray[yPrev + (x + 1)] + 2 * gray[yCurr + (x + 1)] + gray[yNext + (x + 1)]) -
                   (gray[yPrev + (x - 1)] + 2 * gray[yCurr + (x - 1)] + gray[yNext + (x - 1)]);
        const gy = (gray[yNext + (x - 1)] + 2 * gray[yNext + x] + gray[yNext + (x + 1)]) -
                   (gray[yPrev + (x - 1)] + 2 * gray[yPrev + x] + gray[yPrev + (x + 1)]);
        const mag = Math.sqrt(gx * gx + gy * gy);
        totalEdgeEnergy += mag;
        edgeCount++;
        rowGrads[y] += Math.abs(gy);
        colGrads[x] += Math.abs(gx);
      }
    }

    const avgEdgeEnergy = edgeCount > 0 ? totalEdgeEnergy / edgeCount : 0;

    // Directional Variances
    const rowMean = rowGrads.reduce((a, b) => a + b, 0) / h;
    const colMean = colGrads.reduce((a, b) => a + b, 0) / w;
    const rowVar = rowGrads.reduce((a, b) => a + (b - rowMean) ** 2, 0) / h;
    const colVar = colGrads.reduce((a, b) => a + (b - colMean) ** 2, 0) / w;

    // Threshold classification
    if (avgEdgeEnergy < 12) {
      return { pattern: 'Solid', confidence: 0.88 };
    }

    const varRatio = rowVar > 0 ? colVar / rowVar : 1;

    if (varRatio > 2.2 || varRatio < 0.45) {
      return { pattern: 'Striped', confidence: 0.76 };
    }

    if (avgEdgeEnergy > 38 && Math.abs(varRatio - 1) < 0.5) {
      return { pattern: 'Plaid', confidence: 0.72 };
    }

    if (avgEdgeEnergy > 24) {
      return { pattern: 'Floral', confidence: 0.65 };
    }

    return { pattern: 'Textured', confidence: 0.60 };
  }

  /**
   * 3. 100% Offline Category & Smart Title/Description Auto-Fill
   */
  function detectCategoryAndSmartFill(canvas, colorInfo, patternInfo) {
    const w = canvas.width || 1;
    const h = canvas.height || 1;
    const aspectRatio = w / h;

    const primaryHex = colorInfo && colorInfo[0] ? colorInfo[0].hex : '#5b6b8c';
    const hsl = colorInfo && colorInfo[0] ? colorInfo[0].hsl : { h: 210, s: 0.3, l: 0.5 };
    const pattern = patternInfo ? patternInfo.pattern : 'Solid';

    let category = 'Casual Shirt';

    // Heuristic Category Classification
    if (hsl.h >= 190 && hsl.h <= 240 && hsl.s > 0.25 && hsl.l < 0.45) {
      category = aspectRatio < 0.85 ? 'Jeans' : 'Formal Trousers';
    } else if (hsl.h >= 30 && hsl.h <= 55 && hsl.s > 0.2 && hsl.l < 0.6) {
      category = 'Chinos';
    } else if ((hsl.h >= 340 || hsl.h <= 25) && hsl.s > 0.3) {
      category = 'Kurta';
    } else if (pattern === 'Plaid' || pattern === 'Striped') {
      category = 'Casual Shirt';
    } else if (pattern === 'Textured') {
      category = 'Jacket / Blazer / Coat';
    } else if (aspectRatio > 1.2) {
      category = 'Watch / Belt / Sunglasses';
    } else if (aspectRatio < 0.75) {
      category = 'Dress / One-Piece';
    } else if (hsl.l > 0.85) {
      category = 'T-Shirt / Polo';
    }

    // Color Name Descriptor
    let colorName = 'Classic';
    const hDeg = hsl.h, s = hsl.s, l = hsl.l;
    if (l < 0.15) colorName = 'Black';
    else if (l > 0.85) colorName = 'White';
    else if (s < 0.15) colorName = l > 0.5 ? 'Light Grey' : 'Charcoal';
    else if (hDeg >= 345 || hDeg < 15) colorName = 'Crimson';
    else if (hDeg >= 15 && hDeg < 45) colorName = l > 0.6 ? 'Beige / Tan' : 'Brown';
    else if (hDeg >= 45 && hDeg < 70) colorName = 'Gold / Mustard';
    else if (hDeg >= 70 && hDeg < 165) colorName = 'Emerald / Olive';
    else if (hDeg >= 165 && hDeg < 260) colorName = l < 0.35 ? 'Navy' : 'Blue';
    else if (hDeg >= 260 && hDeg < 310) colorName = 'Plum / Purple';
    else colorName = 'Rose / Pink';

    const title = `${colorName} ${pattern !== 'Solid' ? pattern + ' ' : ''}${category.split('/')[0].trim()}`;
    const description = `Tailored ${colorName.toLowerCase()} tone in a ${pattern.toLowerCase()} finish, ideal for versatile pairing.`;

    return {
      category,
      title,
      description,
      hex: primaryHex,
      pattern
    };
  }

  /**
   * 4. 100% Offline Personal Profile Intelligence (Skin Tone & Body Type)
   */
  function analyzeSkinTone(canvas) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    if (!w || !h) {
      return { skinTone: 'Wheatish', undertone: 'Warm Golden', season: 'Warm Autumn', bestColors: ['#C99A3E', '#8C5E75', '#7C8F6E', '#C47F3B'], avoidColors: ['#E5E5E5'], ita: 35 };
    }

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;

    let sumL = 0, sumA = 0, sumB = 0, count = 0;

    for (let i = 0; i < data.length; i += 16) {
      const r = data[i], g = data[i + 1], b = data[i + 2], alpha = data[i + 3];
      if (alpha < 128) continue;

      // YCbCr skin mask conversion
      const y = 0.299 * r + 0.587 * g + 0.114 * b;
      const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
      const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;

      if (y >= 40 && y <= 245 && cb >= 70 && cb <= 140 && cr >= 125 && cr <= 185) {
        // CIELAB L* approximation normalized to 0..100
        const lVal = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 2.55;
        // CIELAB opponent chrominance approximations
        const aVal = (r - g) * (100 / 255);
        // Yellow-blue chrominance: positive indicates warm yellow/golden tones
        const bVal = ((r + g) * 0.5 - b) * (100 / 255) * 1.2;
        sumL += lVal; sumA += aVal; sumB += bVal;
        count++;
      }
    }

    // Fallback: Sample central face/portrait region (30%-70% width, 20%-65% height) if mask produced < 10 points
    if (count < 10) {
      const startX = Math.floor(w * 0.3), endX = Math.floor(w * 0.7);
      const startY = Math.floor(h * 0.2), endY = Math.floor(h * 0.65);
      for (let y = startY; y < endY; y += 2) {
        for (let x = startX; x < endX; x += 2) {
          const idx = (y * w + x) * 4;
          if (data[idx + 3] < 128) continue;
          const r = data[idx], g = data[idx + 1], b = data[idx + 2];
          const lVal = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 2.55;
          const aVal = (r - g) * (100 / 255);
          const bVal = ((r + g) * 0.5 - b) * (100 / 255) * 1.2;
          sumL += lVal; sumA += aVal; sumB += bVal;
          count++;
        }
      }
    }

    const meanL = count > 0 ? sumL / count : 60;
    const meanA = count > 0 ? sumA / count : 12;
    const meanB = count > 0 ? sumB / count : 16;

    // Individual Typology Angle (ITA°): standard dermatological metric
    // ITA = arctan((L* - 50) / b*) * 180 / PI
    const ita = Math.atan2(meanL - 50, Math.max(1, meanB)) * (180 / Math.PI);

    let skinTone = 'Intermediate / Wheatish';
    if (ita > 55) skinTone = 'Fair / Light';
    else if (ita > 28) skinTone = 'Intermediate / Wheatish';
    else if (ita > 10) skinTone = 'Tan / Dusky';
    else skinTone = 'Deep';

    let undertone = 'Warm Golden';
    if (meanB > meanA * 1.08) undertone = 'Warm Golden';
    else if (meanA > meanB * 1.05) undertone = 'Cool Pink / Red';
    else undertone = 'Neutral Olive';

    let season = 'Warm Autumn';
    let bestColors = ['#C99A3E', '#8C5E75', '#7C8F6E', '#C47F3B'];
    let avoidColors = ['#E5E5E5', '#D1D5DB'];

    if (undertone.includes('Cool')) {
      season = 'Cool Winter / Summer';
      bestColors = ['#5B8FD9', '#C4667F', '#8C5E75', '#333B30'];
      avoidColors = ['#C99A3E', '#D9A441'];
    } else if (undertone.includes('Warm')) {
      season = 'Warm Autumn / Spring';
      bestColors = ['#C99A3E', '#7C8F6E', '#C47F3B', '#8C5E75'];
      avoidColors = ['#E5E5E5', '#9CA3AF'];
    } else {
      season = 'Neutral Earth';
      bestColors = ['#7C8F6E', '#8C5E75', '#C99A3E', '#5B8FD9'];
      avoidColors = ['#FF0055'];
    }

    return { skinTone, undertone, season, bestColors, avoidColors, ita: Math.round(ita) };
  }

  function analyzeBodyType(canvas) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    if (!w || !h) {
      return { bodyShape: 'Rectangle / Athletic', advice: 'Structured blazers, layered tops, and straight-fit trousers flatter your balanced posture.' };
    }

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;

    // Check if image has transparency (alpha channel)
    let hasTransparency = false;
    for (let i = 3; i < data.length; i += 32) {
      if (data[i] < 128) { hasTransparency = true; break; }
    }

    // Estimate background color from outer border columns if opaque
    let bgR = 245, bgG = 245, bgB = 245;
    if (!hasTransparency) {
      let bgSumR = 0, bgSumG = 0, bgSumB = 0, bgCount = 0;
      const borderW = Math.max(1, Math.floor(w * 0.08));
      for (let y = 0; y < h; y += 4) {
        for (let x = 0; x < borderW; x += 2) {
          const idx = (y * w + x) * 4;
          bgSumR += data[idx]; bgSumG += data[idx + 1]; bgSumB += data[idx + 2];
          bgCount++;
        }
        for (let x = w - borderW; x < w; x += 2) {
          const idx = (y * w + x) * 4;
          bgSumR += data[idx]; bgSumG += data[idx + 1]; bgSumB += data[idx + 2];
          bgCount++;
        }
      }
      if (bgCount > 0) {
        bgR = bgSumR / bgCount; bgG = bgSumG / bgCount; bgB = bgSumB / bgCount;
      }
    }
    const bgThreshold = 22;

    // Measure foreground width at target percentage with multi-row window smoothing
    function getWidthAtY(yPct) {
      const targetY = Math.floor(h * yPct);
      const halfWindow = Math.min(3, Math.floor(h * 0.02));
      let totalWidth = 0, measuredRows = 0;

      for (let y = Math.max(0, targetY - halfWindow); y <= Math.min(h - 1, targetY + halfWindow); y++) {
        let minX = w, maxX = 0;
        const rowOffset = y * w;
        for (let x = 0; x < w; x++) {
          const idx = (rowOffset + x) * 4;
          let isFg = false;
          if (hasTransparency) {
            isFg = data[idx + 3] > 128;
          } else {
            const dr = data[idx] - bgR, dg = data[idx + 1] - bgG, db = data[idx + 2] - bgB;
            isFg = Math.sqrt(dr * dr + dg * dg + db * db) > bgThreshold;
          }
          if (isFg) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
          }
        }
        if (maxX > minX && (maxX - minX) > w * 0.1) {
          totalWidth += (maxX - minX);
          measuredRows++;
        }
      }
      return measuredRows > 0 ? (totalWidth / measuredRows) : w * 0.5;
    }

    const shoulderW = getWidthAtY(0.25);
    const waistW = getWidthAtY(0.50);
    const hipW = getWidthAtY(0.75);

    const shoulderHipRatio = shoulderW / Math.max(1, hipW);
    const shoulderWaistRatio = shoulderW / Math.max(1, waistW);
    const hipWaistRatio = hipW / Math.max(1, waistW);

    let bodyShape = 'Rectangle / Athletic';
    let advice = 'Structured blazers, layered tops, and straight-fit trousers flatter your balanced posture.';

    if (shoulderHipRatio > 1.15) {
      bodyShape = 'Inverted Triangle';
      advice = 'V-neck shirts, unbuttoned jackets, and relaxed chinos create a balanced silhouette.';
    } else if (hipWaistRatio > 1.18 && shoulderWaistRatio > 1.18) {
      bodyShape = 'Hourglass';
      advice = 'Tailored waistlines, wrap tops, and fitted trousers highlight your natural proportions.';
    } else if (hipW / Math.max(1, shoulderW) > 1.12) {
      bodyShape = 'Pear / Triangle';
      advice = 'Patterned or bright tops paired with dark solid bottoms draw attention upward seamlessly.';
    } else if (waistW / Math.max(1, shoulderW) > 1.05) {
      bodyShape = 'Oval / Rounded';
      advice = 'Vertical patterns, monochrome ensembles, and open Nehru jackets elongate the silhouette.';
    }

    return { bodyShape, advice, shoulderHipRatio: Math.round(shoulderHipRatio * 100) / 100 };
  }

  function analyzePersonalProfile(canvas) {
    const skin = analyzeSkinTone(canvas);
    const body = analyzeBodyType(canvas);
    return {
      skinTone: skin.skinTone,
      undertone: skin.undertone,
      season: skin.season,
      bestColors: skin.bestColors,
      avoidColors: skin.avoidColors,
      bodyShape: body.bodyShape,
      advice: body.advice,
      analyzedAt: new Date().toISOString()
    };
  }

  // Expose global interface
  window.PoshakColorUtils = {
    extractDominantColors,
    detectPattern,
    detectCategoryAndSmartFill,
    analyzeSkinTone,
    analyzeBodyType,
    analyzePersonalProfile,
    rgbToHex,
    rgbToHsl
  };

})();
