
'use strict';

const family = document.querySelector('#family');
const size = document.querySelector('#size');
const sizeValue = document.querySelector('#size-value');
const sample = document.querySelector('#sample');
const preview = document.querySelector('#preview');
const artboard = document.querySelector('#artboard');
const status = document.querySelector('#preview-status');
const fallback = document.querySelector('#fallback');
const presets = [...document.querySelectorAll('[data-sample]')];
const glyphs = window.emberforgeGlyphs;
const sourceSize = 96;
const colors = { vellessaire: '#241c16', petalboogie: '#482518', voxarclade: '#defbf5' };
const examples = {
  en: 'The quick brown fox jumps over the lazy dog.',
  tr: 'Pijamalı hasta yağız şoföre çabucak güvendi.',
  pl: 'Pchnąć w tę łódź jeża lub ośm skrzyń fig.'
};
const defaults = {
  vellessaire: 'The art of quiet distinction.',
  petalboogie: 'Good times grow here.',
  voxarclade: 'Signal acquired. Sector 09.'
};
const atlases = new Map();
let revision = 0;

function atlasFor(key) {
  if (!atlases.has(key)) {
    const image = new Image();
    const ready = new Promise((resolve, reject) => {
      image.onload = () => {
        const atlas = document.createElement('canvas');
        atlas.width = image.naturalWidth;
        atlas.height = image.naturalHeight;
        const draw = atlas.getContext('2d');
        draw.drawImage(image, 0, 0);
        draw.globalCompositeOperation = 'source-in';
        draw.fillStyle = colors[key];
        draw.fillRect(0, 0, atlas.width, atlas.height);
        resolve(atlas);
      };
      image.onerror = reject;
      image.src = 'assets/' + key + '-glyphs.png';
    });
    atlases.set(key, ready);
  }
  return atlases.get(key);
}

function layout(text, widths, maxWidth) {
  const lines = [];
  for (const paragraph of text.split('\n')) {
    let line = [];
    let width = 0;
    for (const word of paragraph.match(/\S+| +/gu) || []) {
      const characters = [...word];
      const wordWidth = characters.reduce((total, c) => total + widths(c), 0);
      if (line.length && word.trim() && width + wordWidth > maxWidth) {
        lines.push(line);
        line = [];
        width = 0;
      }
      for (const character of characters) {
        if (!line.length && character === ' ') continue;
        const advance = widths(character);
        if (line.length && width + advance > maxWidth) {
          lines.push(line);
          line = [];
          width = 0;
          if (character === ' ') continue;
        }
        line.push(character);
        width += advance;
      }
    }
    lines.push(line);
  }
  return lines;
}

async function render() {
  const current = ++revision;
  const key = family.value;
  const fontSize = Number(size.value);
  const text = sample.value.normalize('NFC').replace(/\r\n?/g, '\n').replace(/\t/g, ' ');
  const tables = glyphs[key];
  artboard.dataset.face = key;
  sizeValue.value = fontSize + ' px';
  preview.setAttribute('aria-label', family.selectedOptions[0].text + ' specimen: ' + text);
  if (!text.trim()) {
    preview.hidden = true;
    fallback.hidden = false;
    fallback.textContent = 'Enter text above to preview it.';
    status.textContent = '';
    return;
  }
  try {
    const atlas = await atlasFor(key);
    if (current !== revision) return;
    const inset = Number.parseFloat(getComputedStyle(artboard).paddingInlineStart) + Number.parseFloat(getComputedStyle(artboard).paddingInlineEnd);
    const width = Math.max(1, Math.floor(artboard.clientWidth - inset));
    const scale = fontSize / sourceSize;
    const lookup = (c) => tables[c] || tables['?'];
    const lines = layout(text, c => lookup(c)[6] * scale, width - fontSize * .12);
    const lineHeight = fontSize * 1.33;
    const height = Math.ceil(lines.length * lineHeight + fontSize * .18);
    const dpi = Math.min(window.devicePixelRatio || 1, 2);
    preview.hidden = false;
    fallback.hidden = true;
    preview.width = Math.ceil(width * dpi);
    preview.height = Math.ceil(height * dpi);
    const ctx = preview.getContext('2d');
    ctx.scale(dpi, dpi);
    for (const [row, line] of lines.entries()) {
      let x = fontSize * .05;
      const y = fontSize * 1.03 + row * lineHeight;
      for (const character of line) {
        const [sx, sy, w, h, left, top, advance] = lookup(character);
        if (w && h) ctx.drawImage(atlas, sx, sy, w, h, x + left * scale, y + top * scale, w * scale, h * scale);
        x += advance * scale;
      }
    }
    const unsupported = [...new Set([...text].filter(c => c !== '\n' && !Object.hasOwn(tables, c)))];
    status.textContent = unsupported.length ? 'Characters outside the tester repertoire appear as question marks.' : '';
  } catch {
    if (current !== revision) return;
    preview.hidden = true;
    fallback.hidden = false;
    fallback.textContent = 'The interactive specimen could not load. The collection above shows each typeface in use.';
    status.textContent = '';
  }
}

function selectSample(language) {
  for (const button of presets) button.setAttribute('aria-pressed', String(button.dataset.sample === language));
}
for (const button of presets) {
  button.addEventListener('click', () => {
    sample.value = examples[button.dataset.sample];
    selectSample(button.dataset.sample);
    render();
  });
}
for (const link of document.querySelectorAll('.test-face')) {
  link.addEventListener('click', () => {
    family.value = link.dataset.face;
    if (!sample.value.trim() || Object.values(defaults).includes(sample.value)) {
      sample.value = defaults[family.value];
      selectSample(null);
    }
    render();
  });
}
sample.addEventListener('input', () => {
  selectSample(null);
  render();
});
size.addEventListener('input', render);
family.addEventListener('change', render);
let lastWidth = 0;
new ResizeObserver(() => {
  if (artboard.clientWidth === lastWidth) return;
  lastWidth = artboard.clientWidth;
  render();
}).observe(artboard);
render();

