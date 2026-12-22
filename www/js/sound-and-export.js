/**
 * MYCALC Sound Synthesizer (Web Audio API) & LCD Screenshot Exporter (Canvas)
 * Zero external dependencies, works 100% offline.
 */
(function (global) {
  'use strict';

  let audioCtx = null;

  function playKeyClick(isSpecial = false) {
    try {
      const Ctx = global.AudioContext || global.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume();

      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(isSpecial ? 620 : 480, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.032);

      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.036);
    } catch {
      // Ignore audio errors on restricted devices
    }
  }

  /**
   * Renders the current LCD text & status into a crisp high-DPI PNG Blob
   * style: 'lcd' (pure white background for notes/printing) | 'frame' (with MYCALC bezel)
   */
  function captureLCDToBlob(opts) {
    const {
      style = 'lcd',
      modelName = 'MYCALC 680X EDU',
      statusText = 'Math  DEG',
      modeLabel = 'Tính thường',
      exprText = '',
      resultText = ''
    } = opts || {};

    return new Promise((resolve, reject) => {
      const scale = 2;
      const w = style === 'frame' ? 540 : 480;
      const h = style === 'frame' ? 236 : 168;
      const canvas = document.createElement('canvas');
      canvas.width = w * scale;
      canvas.height = h * scale;
      const ctx = canvas.getContext('2d');
      ctx.scale(scale, scale);

      let lx = 0, ly = 0, lw = w, lh = h;
      if (style === 'frame') {
        // Outer shell card
        roundRect(ctx, 0, 0, w, h, 20);
        ctx.fillStyle = '#f1f5f9';
        ctx.fill();
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Brand header
        ctx.fillStyle = '#1e3a8a';
        ctx.font = '800 18px "Segoe UI", system-ui, sans-serif';
        ctx.fillText('MYCALC®', 24, 34);
        ctx.fillStyle = '#2563eb';
        ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(modelName.replace('MYCALC ', ''), 118, 34);
        ctx.fillStyle = '#64748b';
        ctx.font = '600 11px "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('SCIENTIFIC CALCULATOR', w - 24, 34);
        ctx.textAlign = 'left';

        lx = 22; ly = 48; lw = w - 44; lh = h - 70;
      }

      // LCD panel
      roundRect(ctx, lx + 1, ly + 1, lw - 2, lh - 2, style === 'frame' ? 10 : 8);
      ctx.fillStyle = style === 'frame' ? '#dfe7dc' : '#ffffff';
      ctx.fill();
      ctx.strokeStyle = style === 'frame' ? '#64748b' : '#0f172a';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Status strip
      ctx.fillStyle = '#334155';
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.fillText(statusText, lx + 14, ly + 22);
      ctx.textAlign = 'right';
      ctx.fillText(modeLabel, lx + lw - 14, ly + 22);
      ctx.textAlign = 'left';

      // Divider
      ctx.strokeStyle = 'rgba(15,23,42,0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(lx + 12, ly + 30);
      ctx.lineTo(lx + lw - 12, ly + 30);
      ctx.stroke();

      // Expression
      ctx.fillStyle = '#0f172a';
      ctx.font = '600 24px "Cambria Math", "Segoe UI", Georgia, serif';
      const cleanExpr = (exprText || '').trim();
      ctx.fillText(truncateCanvasText(ctx, cleanExpr, lw - 32), lx + 16, ly + 72);

      // Result (bottom-right)
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 30px "Cambria Math", "Segoe UI", Georgia, serif';
      ctx.textAlign = 'right';
      const cleanRes = (resultText || '').trim();
      ctx.fillText(truncateCanvasText(ctx, cleanRes, lw - 32), lx + lw - 16, ly + lh - 22);
      ctx.textAlign = 'left';

      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Không thể tạo ảnh LCD'));
      }, 'image/png');
    });
  }

  function truncateCanvasText(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    let t = text;
    while (t.length > 1 && ctx.measureText(t + '…').width > maxW) {
      t = t.slice(0, -1);
    }
    return t + '…';
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  async function exportLCDImage(opts) {
    const blob = await captureLCDToBlob(opts);
    // Try clipboard first
    if (navigator.clipboard && global.ClipboardItem) {
      try {
        await navigator.clipboard.write([new global.ClipboardItem({ 'image/png': blob })]);
        return { method: 'clipboard', blob };
      } catch {
        // Fallback to download
      }
    }
    downloadBlob(blob, `MYCALC-LCD-${Date.now()}.png`);
    return { method: 'download', blob };
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  global.MyCalcExtras = {
    playKeyClick,
    exportLCDImage,
    downloadBlob,
    captureLCDToBlob
  };
})(window);
