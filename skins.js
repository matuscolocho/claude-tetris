'use strict';

const Skins = (() => {
  const STORAGE_KEY = 'tetris.skin';
  const DEFAULT_SKIN = 'retro';
  const root = document.documentElement;
  const isLight = () => root.dataset.theme === 'light';

  const PASTEL_DARK = [null, '#a3e0ea', '#fbe7a1', '#d3b5ee', '#b0e2b4', '#f5aeb5', '#a4bdf4', '#fbc99a', '#b9bdca'];
  const PASTEL_LIGHT = [null, '#7accd9', '#f0cb5a', '#b88fdd', '#86c98d', '#ec8790', '#7f9fe6', '#f3a661', '#9a9fb1'];
  const NEON = [null, '#00f0ff', '#fff200', '#c840ff', '#39ff14', '#ff2d55', '#3d7bff', '#ff8a00', '#c8d4e8'];
  const PIXEL = [null, '#00b0b8', '#f8c000', '#9850f0', '#38a838', '#e03828', '#3868f8', '#f07818', '#808898'];

  // 10 × 10 "píxeles" por bloque: # contorno, + luz, - sombra, . color base
  const PIXEL_TEXTURE = [
    '##########',
    '#++++++++#',
    '#+......-#',
    '#+.++.-.-#',
    '#+.+.-..-#',
    '#+..-.-.-#',
    '#+.-.-..-#',
    '#+......-#',
    '#+-------#',
    '##########',
  ];
  const PIXEL_SHADES = {
    '#': 'rgba(0,0,0,0.55)',
    '+': 'rgba(255,255,255,0.45)',
    '-': 'rgba(0,0,0,0.28)',
  };

  // palette() se evalúa al dibujar: los colores de Retro están en game.js, que carga después.
  // Las skins con paint() se prerenderizan; margin es el espacio extra para el resplandor.
  // ghostBoost aclara la pieza fantasma donde el fondo casi negro la escondería.
  const SKINS = {
    retro: {
      palette: () => (isLight() ? Object.assign([...COLORS], LIGHT_COLORS) : COLORS),
      draw: drawFlat,
    },
    neon: { palette: () => NEON, draw: drawSprite, paint: paintNeon, margin: 12, ghostBoost: 2, forcesDark: true },
    pastel: { palette: () => (isLight() ? PASTEL_LIGHT : PASTEL_DARK), draw: drawSprite, paint: paintPastel, margin: 0 },
    pixel: { palette: () => PIXEL, draw: drawSprite, paint: paintPixel, margin: 0, ghostBoost: 1.6 },
  };

  const sprites = new Map();
  let current = readStored();
  root.dataset.skin = current;

  function isValid(name) {
    return Object.prototype.hasOwnProperty.call(SKINS, name);
  }

  function readStored() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return isValid(stored) ? stored : DEFAULT_SKIN;
    } catch {
      return DEFAULT_SKIN;
    }
  }

  function drawFlat(context, x, y, color, size) {
    context.fillStyle = color;
    context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
    // highlight
    context.fillStyle = 'rgba(255,255,255,0.12)';
    context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
  }

  function drawSprite(context, x, y, color, size) {
    const { paint, margin } = SKINS[current];
    const key = `${current}|${color}|${size}`;
    let sprite = sprites.get(key);
    if (!sprite) {
      sprite = document.createElement('canvas');
      sprite.width = sprite.height = size + margin * 2;
      const spriteCtx = sprite.getContext('2d');
      spriteCtx.translate(margin, margin);
      paint(spriteCtx, color, size);
      sprites.set(key, sprite);
    }
    context.drawImage(sprite, x * size - margin, y * size - margin);
  }

  function roundedPath(context, x, y, w, h, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + w, y, x + w, y + h, radius);
    context.arcTo(x + w, y + h, x, y + h, radius);
    context.arcTo(x, y + h, x, y, radius);
    context.arcTo(x, y, x + w, y, radius);
    context.closePath();
  }

  function paintNeon(context, color, size) {
    context.shadowColor = color;
    context.shadowBlur = 12;
    context.fillStyle = color;
    context.fillRect(3, 3, size - 6, size - 6);
    context.shadowBlur = 0;
    // centro oscuro: el bloque se lee como un tubo encendido
    context.fillStyle = 'rgba(0,0,0,0.55)';
    context.fillRect(6, 6, size - 12, size - 12);
    context.strokeStyle = 'rgba(255,255,255,0.6)';
    context.lineWidth = 1;
    context.strokeRect(4.5, 4.5, size - 9, size - 9);
  }

  function paintPastel(context, color, size) {
    roundedPath(context, 1, 1, size - 2, size - 2, 8);
    context.fillStyle = color;
    context.fill();
    roundedPath(context, 5, 4, size - 10, 6, 3);
    context.fillStyle = 'rgba(255,255,255,0.35)';
    context.fill();
  }

  function paintPixel(context, color, size) {
    const unit = size / PIXEL_TEXTURE.length;
    context.fillStyle = color;
    context.fillRect(0, 0, size, size);
    PIXEL_TEXTURE.forEach((row, r) => {
      [...row].forEach((shade, c) => {
        if (!PIXEL_SHADES[shade]) return;
        context.fillStyle = PIXEL_SHADES[shade];
        context.fillRect(c * unit, r * unit, unit, unit);
      });
    });
  }

  function drawBlock(context, x, y, colorIndex, size, alpha) {
    if (!colorIndex) return;
    const skin = SKINS[current];
    context.globalAlpha = Math.min(1, (alpha ?? 1) * (skin.ghostBoost ?? 1));
    skin.draw(context, x, y, skin.palette()[colorIndex], size);
    context.globalAlpha = 1;
  }

  function syncThemeButton() {
    const themeBtn = document.getElementById('theme-toggle');
    const locked = Boolean(SKINS[current].forcesDark);
    themeBtn.disabled = locked;
    themeBtn.title = locked ? 'La skin Neon siempre usa fondo negro' : '';
  }

  function select(name) {
    if (!isValid(name)) return;
    current = name;
    root.dataset.skin = name;
    try {
      localStorage.setItem(STORAGE_KEY, name);
    } catch {
      // sin almacenamiento: la skin dura lo que la página
    }
    syncThemeButton();
    draw(); // repintar también en pausa / game over
    drawNext();
  }

  document.addEventListener('DOMContentLoaded', () => {
    const picker = document.getElementById('skin-select');
    let heldKey = null;

    picker.value = current;
    syncThemeButton();

    picker.addEventListener('change', () => {
      picker.blur(); // que Espacio y flechas sigan siendo del juego
      select(picker.value);
    });
    picker.addEventListener('keydown', e => {
      heldKey = e.code;
      e.stopPropagation();
      if (e.code === 'Escape') picker.blur();
    });
    // Si la tecla sigue pulsada tras el blur(), sus repeticiones no deben llegar al juego
    window.addEventListener('keydown', e => {
      if (e.target === picker) return;
      if (e.repeat && e.code === heldKey) {
        e.preventDefault();
        e.stopPropagation();
      } else {
        heldKey = null;
      }
    }, true);
  });

  return { drawBlock, select };
})();
