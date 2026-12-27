/** Colours of walls and roofs as people write them into OpenStreetMap, as RGB565; 0 = not said. */

const NAMED: Record<string, string> = {
  white: '#f2f0ea', black: '#1e1e20', grey: '#9a9a98', gray: '#9a9a98', lightgrey: '#c4c4c0', lightgray: '#c4c4c0', darkgrey: '#66676a', darkgray: '#66676a', silver: '#b9bcc0',
  red: '#a8382c', darkred: '#7a2320', brown: '#7d543a', maroon: '#6b2a26', orange: '#d28142', yellow: '#dcc06a', gold: '#c9a13b', beige: '#d9c9a4', cream: '#e6dcc0', ivory: '#ece6d2', tan: '#c8a878',
  green: '#4c7d50', darkgreen: '#2f5a3c', lightgreen: '#9cc39a', olive: '#7d7a42', blue: '#3e659c', lightblue: '#9dbfd8', darkblue: '#2a3f6b', navy: '#25355c', cyan: '#7fc1c6', turquoise: '#4fa8a6', teal: '#2f7a7a',
  pink: '#d9a6a0', purple: '#7b5a86', violet: '#7b5a86', salmon: '#d99a80', peach: '#e3b795', sand: '#d3bd8f', terracotta: '#b0623f', bronze: '#8a6a3c', copper: '#a86b45', brick: '#9c5239', wheat: '#e0cda0', khaki: '#b3a672', lightyellow: '#ebe0ad', lightbrown: '#b08d68', darkbrown: '#5a3d2c', darkorange: '#c56a2c', firebrick: '#93312a', chocolate: '#8a5230', sienna: '#8f5638', slategray: '#6c7884', slategrey: '#6c7884', dimgray: '#66676a', whitesmoke: '#eceae4', lightskyblue: '#9dbfd8', steelblue: '#5b83a8',
};

/** #0000ff is what a colour picker offers, not what anybody paints a roof with: such colours come down to real paint. */
function paintable(rgb: number[]): number[] {
  const [hi, lo] = [Math.max(...rgb) / 255, Math.min(...rgb) / 255];
  const light = (hi + lo) / 2;
  const rich = hi === lo ? 0 : (hi - lo) / (1 - Math.abs(2 * light - 1));
  if (rich < 0.5 || light > 0.8 || light < 0.16) return rgb;
  const [r, g, b] = rgb.map((v) => v / 255);
  let hue = (hi === r ? ((g - b) / (hi - lo) + 6) % 6 : hi === g ? (b - r) / (hi - lo) + 2 : (r - g) / (hi - lo) + 4) * 60;
  if (hue > 212 && hue < 262) hue = 212;
  const green = hue > 75 && hue < 165;
  const s = green ? 0.27 : 0.46;
  const l = Math.min(Math.max(light, 0.34), hue < 70 && hue > 22 ? 0.58 : 0.43);
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const at = (n: number) => {
    const k = (n + hue / 30) % 12;
    return Math.round((l - (c / 2) * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255);
  };
  return [at(0), at(8), at(4)];
}

export function colour565(text: string | undefined): number {
  if (!text) return 0;
  const word = text.split(';')[0].trim().toLowerCase().replace(/[\s_-]/g, '');
  const hex = (NAMED[word] ?? word).match(/^#?([0-9a-f]{6}|[0-9a-f]{3})$/)?.[1];
  if (!hex) return 0;
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex;
  const [r, g, b] = paintable([0, 2, 4].map((i) => Number.parseInt(full.slice(i, i + 2), 16)));
  // 0 means "nobody has said", so black is one step lighter than black
  return ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3) || 0x0841;
}

/** 0 unknown, 1 flat, 2 gabled, 3 hipped, 4 pyramid, 5 dome, 6 one slope, 7 round */
export function roofShape(text: string | undefined): number {
  if (!text) return 0;
  if (text === 'flat') return 1;
  if (/^(gabled|gambrel|saltbox|cross_gabled|crosspitched|side_half-hipped)$/.test(text)) return 2;
  if (/hipped|mansard|many/.test(text)) return 3;
  if (/^(pyramidal|cone|conical)$/.test(text)) return 4;
  if (/^(dome|onion|half-dome)$/.test(text)) return 5;
  if (/^(skillion|lean_to|sawtooth|butterfly)$/.test(text)) return 6;
  return text === 'round' ? 7 : 0;
}

/** 0 unknown, 1 plaster, 2 brick, 3 panels or stone slabs, 4 glass, 5 wood, 6 metal */
export function wallMaterial(text: string | undefined): number {
  if (!text) return 0;
  if (/brick/.test(text)) return 2;
  if (/plaster|cement|stucco|adobe|loam/.test(text)) return 1;
  if (/panel|concrete|stone|limestone|marble|granite|tiles|block/.test(text)) return 3;
  if (/glass|mirror/.test(text)) return 4;
  if (/wood|timber/.test(text)) return 5;
  return /metal|steel|tin|aluminium|sheet|plastic|vinyl/.test(text) ? 6 : 0;
}
