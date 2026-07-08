(() => {
  const NS = "http://www.w3.org/2000/svg";

  const FONTS = {
    mono: {
      stack: 'ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, "Liberation Mono", monospace',
      w: 0.62,
    },
    sans: {
      stack: '"Helvetica Neue", Helvetica, "Arial Narrow", Arial, sans-serif',
      w: 0.68,
    },
    cjk: {
      stack: '"Hiragino Kaku Gothic ProN", "Hiragino Sans", "Yu Gothic", "Noto Sans JP", sans-serif',
      w: 1.04,
    },
  };
  const CJK_RE = /[぀-ヿ㐀-鿿]/;

  const svg = document.getElementById("microGraphicSvg");
  const previewCanvas = document.getElementById("previewCanvas");
  const previewFrame = document.getElementById("previewFrame");
  const seedInput = document.getElementById("seedInput");
  const modeSelect = document.getElementById("modeSelect");
  const paletteSelect = document.getElementById("paletteSelect");
  const harmonySelect = document.getElementById("harmonySelect");
  const colorCountInput = document.getElementById("colorCountInput");
  const paletteStrip = document.getElementById("paletteStrip");
  const densityInput = document.getElementById("densityInput");
  const jitterInput = document.getElementById("jitterInput");
  const wearInput = document.getElementById("wearInput");
  const biteInput = document.getElementById("biteInput");
  const blurInput = document.getElementById("blurInput");
  const textureInput = document.getElementById("textureInput");
  const heroInput = document.getElementById("heroInput");
  const tokenInputs = [
    document.getElementById("token1Input"),
    document.getElementById("token2Input"),
    document.getElementById("token3Input"),
  ];
  const sizeSelect = document.getElementById("sizeSelect");
  const luckyButton = document.getElementById("luckyButton");
  const exportSvgButton = document.getElementById("exportSvgButton");
  const exportPngButton = document.getElementById("exportPngButton");
  const readoutMode = document.getElementById("readoutMode");
  const readoutId = document.getElementById("readoutId");
  const statusStrip = document.getElementById("statusStrip");
  const buildPill = document.getElementById("buildPill");

  const palettes = [
    { id: "orange", name: "Orange / paper", bg: "#ec6c38", ink: "#fff3e7", dim: "#ffd9c4", faint: "#f0956b", punch: "#ffffff" },
    { id: "paper", name: "Paper / ink", bg: "#efece3", ink: "#17140f", dim: "#6f6a5f", faint: "#c4bfb1", punch: "#e5551f" },
    { id: "mist", name: "Mist / orange", bg: "#d8d8d2", ink: "#e8531c", dim: "#ec764a", faint: "#efa07d", punch: "#d43a0a" },
    { id: "lime", name: "Black / lime", bg: "#0b0b0a", ink: "#d9f118", dim: "#b3c514", faint: "#464a0e", punch: "#f2ff62" },
    { id: "charcoal", name: "Charcoal / mist", bg: "#3f4245", ink: "#e6e2d6", dim: "#b3aea1", faint: "#6a6d6e", punch: "#ffffff" },
    { id: "olive", name: "Olive console", bg: "#70756e", ink: "#17190f", dim: "#2e3527", faint: "#8e938c", punch: "#0c0e08" },
    { id: "acid", name: "Acid green", bg: "#a8d243", ink: "#131708", dim: "#33430f", faint: "#86b038", punch: "#000000" },
    { id: "lavender", name: "Lavender label", bg: "#c9c6ce", ink: "#17151a", dim: "#57535e", faint: "#a9a5b0", punch: "#000000" },
  ];

  const orgNames = ["AXIOM", "SUMMIT", "COBALT", "NUCLEUS", "RADIAN", "ATLAS", "MERIDIAN", "VECTOR", "HELIX", "CARGO", "DELTA", "NOVA", "APEX", "ORBITAL"];
  const orgKinds = ["SYSTEMS", "STUDIO", "WORKS", "LABS", "INDUSTRIES", "ENGINEERING", "DIVISION", "OFFICE"];
  const wordTitles = [
    "CARGO BAY", "FIELD STATION", "DATA SYSTEMS", "CONTROL UNIT", "VECTOR PATH", "OPERATIONS LAB",
    "DIGITAL FARM", "AUTONOMOUS UNITS", "TECHNICAL TESTING", "EXPERIMENTAL LAB", "SAMPLE BAY",
    "CORE", "MAIN", "SYS", "CONFIG", "EPOCH",
  ];
  const cjkTitles = ["信号", "同期", "端末", "出力", "基板", "電源", "演算", "記録", "方式", "制御", "検証", "起動", "回路", "接続", "解析"];
  const cjkSubs = ["接続同期", "起動接続", "制御方式", "記録稿", "解析基板", "電源信号", "起動停止"];
  const barPrefixes = ["QC", "SKU", "SDI", "MFG", "CAM", "CH", "GEN", "TEST", "FEED", "PART", "REV", "VTR", "DOC", "SPEC", "VOL"];
  const barKinds = ["UNIT CARD", "SPEC SHEET", "DATA LABEL", "READOUT", "RECORD", "REPORT"];
  const statusVerbs = ["LOGGED", "OFFLINE", "ON AIR", "QUEUED", "VERIFIED", "SEALED", "STANDBY", "RESTRICTED", "FAULT", "IDLE", "LIVE", "REJECT", "NOMINAL", "INDEXED", "DECLASSIFIED"];
  const statusStates = ["FAULT", "SEALED", "CUE", "PASSED", "QUEUED", "RUNNING", "INDEXED", "REJECT", "STANDBY", "ONLINE", "FEED OK", "LIVE", "SIGNAL LOST"];
  const footerRights = ["HANDLE WITH CARE", "TORQUE VERIFIED", "BROADCAST GRADE", "UPLINK STABLE", "COLOR BARS SET", "ACCESS LOGGED", "ALTERNATING FREQUENCY IDENTIFIED"];
  const glyphKinds = ["crosshair", "target", "roundel", "sun", "sunburst", "diamond", "boxx", "globe", "db", "octagon", "hexagon", "star", "bolt", "arrowbox", "chevrons", "hatch", "plus"];

  let currentMeta = null;
  let previewDrawId = 0;
  let previewFrameId = 0;
  // Custom-text state. Tokens substitute into random copy via a DEDICATED rng
  // stream so typing them never re-rolls the composition; maybeToken always
  // consumes the same number of draws to keep substitution positions stable.
  let customTokens = [];
  let tokenRng = null;

  function maybeToken(value, probability = 0.22) {
    if (!tokenRng || !customTokens.length) return value;
    const swap = tokenRng.chance(probability);
    const picked = tokenRng.pick(customTokens);
    return swap ? picked : value;
  }

  function guessFont(value) {
    if (CJK_RE.test(value)) return "cjk";
    if (/^[\d\sOX#./-]+$/i.test(value)) return "mono";
    return "sans";
  }

  class Rng {
    constructor(seed) {
      this.seed = seed || "seed";
      this.state = hashString(this.seed) || 0x6d2b79f5;
      this.next();
      this.next();
    }
    next() {
      let t = (this.state += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    int(min, max) {
      return Math.floor(this.next() * (max - min + 1)) + min;
    }
    float(min, max) {
      return this.next() * (max - min) + min;
    }
    chance(probability) {
      return this.next() < probability;
    }
    pick(items) {
      return items[this.int(0, items.length - 1)];
    }
  }

  function hashString(value) {
    let h = 2166136261;
    for (let i = 0; i < value.length; i += 1) {
      h ^= value.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    // murmur3 finalizer: structurally similar seeds otherwise cluster the first draws
    h ^= h >>> 16;
    h = Math.imul(h, 0x85ebca6b);
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35);
    h ^= h >>> 16;
    return h >>> 0;
  }

  function round(value) {
    return Math.round(value * 10) / 10;
  }

  function blurDeviation(value) {
    const s = Math.max(0, Number(value) || 0) / 10;
    return Math.round((0.75 + 1.25 * s) * 100) / 100;
  }

  // ---- color utilities (inlined WCAG 2.x math, ported from palette/contrast.js)
  // Kept self-contained here — no cross-file dependency. Named to avoid the
  // existing hex(rng, len) generator, e.g. rgbToHex / hslToHex.

  function clampNum(n, min, max) {
    return Math.min(max, Math.max(min, n));
  }

  function channelToHex(n) {
    const v = clampNum(Math.round(n), 0, 255).toString(16);
    return v.length === 1 ? "0" + v : v;
  }

  // { r, g, b } (0..255) -> "#rrggbb".
  function rgbToHex(rgb) {
    return "#" + channelToHex(rgb.r) + channelToHex(rgb.g) + channelToHex(rgb.b);
  }

  // "#rgb" / "#rrggbb" (with or without leading #) -> { r, g, b }, or null.
  function hexToRgb(input) {
    let h = String(input).trim().replace(/^#/, "").toLowerCase();
    if (/^[0-9a-f]{3}$/.test(h)) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (!/^[0-9a-f]{6}$/.test(h)) return null;
    return {
      r: parseInt(h.slice(0, 2), 16),
      g: parseInt(h.slice(2, 4), 16),
      b: parseInt(h.slice(4, 6), 16),
    };
  }

  // { r, g, b } (0..255) -> { h: 0..360, s: 0..100, l: 0..100 }.
  function rgbToHsl(rgb) {
    const r = rgb.r / 255;
    const g = rgb.g / 255;
    const b = rgb.b / 255;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const l = (max + min) / 2;
    let h = 0;
    let s = 0;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
  }

  function hueToRgb(p, q, t) {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  }

  // { h: 0..360, s: 0..100, l: 0..100 } -> { r, g, b } (0..255).
  function hslToRgb(hsl) {
    const h = (((hsl.h % 360) + 360) % 360) / 360;
    const s = clampNum(hsl.s, 0, 100) / 100;
    const l = clampNum(hsl.l, 0, 100) / 100;
    let r;
    let g;
    let b;
    if (s === 0) {
      r = g = b = l; // achromatic
    } else {
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      r = hueToRgb(p, q, h + 1 / 3);
      g = hueToRgb(p, q, h);
      b = hueToRgb(p, q, h - 1 / 3);
    }
    return { r: Math.round(r * 255), g: Math.round(g * 255), b: Math.round(b * 255) };
  }

  function hslToHex(h, s, l) {
    return rgbToHex(hslToRgb({ h, s, l }));
  }

  // sRGB gamma expansion for one 0..255 channel (WCAG 2.x).
  function linearizeChannel(channel) {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  }

  // WCAG relative luminance for an { r, g, b } color, range 0..1.
  function relativeLuminance(rgb) {
    return (
      0.2126 * linearizeChannel(rgb.r) +
      0.7152 * linearizeChannel(rgb.g) +
      0.0722 * linearizeChannel(rgb.b)
    );
  }

  // Full-precision contrast ratio between two hex colors (1..21), NaN if invalid.
  function contrastRatio(hexA, hexB) {
    const a = hexToRgb(hexA);
    const b = hexToRgb(hexB);
    if (!a || !b) return NaN;
    const la = relativeLuminance(a);
    const lb = relativeLuminance(b);
    const lighter = Math.max(la, lb);
    const darker = Math.min(la, lb);
    return (lighter + 0.05) / (darker + 0.05);
  }

  // Linear RGB-space blend a -> b by t in [0,1], returns "#rrggbb".
  function mixHex(aHex, bHex, t) {
    const a = hexToRgb(aHex);
    const b = hexToRgb(bHex);
    if (!a || !b) return aHex;
    return rgbToHex({
      r: a.r + (b.r - a.r) * t,
      g: a.g + (b.g - a.g) * t,
      b: a.b + (b.b - a.b) * t,
    });
  }

  // ---- harmony palette generator ----------------------------------------------

  const HARMONIES = ["mono", "analogous", "complement", "triad"];

  // Push lightness along dir (+1 toward white, -1 toward black) at fixed hue/sat
  // until the color meets `target` contrast against bg; clamps at the pole.
  function solveForContrast(h, s, bgHex, target, dir, startL) {
    let l = clampNum(startL, 0, 100);
    let hex = hslToHex(h, s, l);
    for (let i = 0; i < 100 && contrastRatio(hex, bgHex) < target; i += 1) {
      const nextL = clampNum(l + dir * 2, 0, 100);
      if (nextL === l) break; // hit the pole, cannot get any further
      l = nextL;
      hex = hslToHex(h, s, l);
    }
    return hex;
  }

  // Deterministic seed-driven palette with WCAG-guaranteed contrast and a
  // color-harmony rule. Uses a DEDICATED rng stream so changing harmony or
  // colorCount only recolors the art — it never touches the main composition rng.
  // Same (seed, harmony, colorCount) always yields an identical palette.
  function generatePalette(seed, harmony, colorCount) {
    const rng = new Rng(`${seed}::palette:${harmony}:${colorCount}`);
    const kind = harmony === "auto" ? rng.pick(HARMONIES) : harmony;
    const count = clampNum(Math.round(Number(colorCount) || 3), 2, 5);

    const h0 = rng.int(0, 359);
    const lightBg = rng.chance(0.5); // light paper + dark ink, or the reverse

    // bg: low-to-mid saturation, lightness by direction.
    const bg = hslToHex(h0, rng.int(8, 34), lightBg ? rng.int(86, 95) : rng.int(6, 16));

    // ink: same hue, pushed toward the opposite pole until >= 5.5:1.
    const inkDir = lightBg ? -1 : 1;
    const ink = solveForContrast(h0, rng.int(12, 55), bg, 5.5, inkDir, lightBg ? 24 : 82);

    // accents: extra hues per harmony rule, each pushed to >= 4.5:1 vs bg so they
    // stay legible as accent text/marks. Count = colorCount - 2.
    const accentCount = clampNum(count - 2, 0, 3);
    const accentDir = lightBg ? -1 : 1;
    const accentStartL = lightBg ? 40 : 66;
    const accents = [];
    for (let i = 0; i < accentCount; i += 1) {
      let ah;
      let asat = rng.int(52, 92);
      if (kind === "mono") {
        ah = h0;
        asat = rng.int(30, 70);
      } else if (kind === "analogous") {
        const step = rng.int(20, 40) * (i % 2 === 0 ? 1 : -1);
        ah = h0 + step * (Math.floor(i / 2) + 1);
      } else if (kind === "complement") {
        ah = h0 + 180 + rng.int(-12, 12);
      } else {
        // triad
        ah = h0 + (i === 0 ? 120 : 240) + rng.int(-10, 10);
      }
      accents.push(solveForContrast(ah, asat, bg, 4.5, accentDir, accentStartL));
    }

    // punch: first accent, or (at count=2) a fresh high-contrast off-hue color.
    let punch;
    if (accents.length) {
      punch = accents[0];
    } else {
      const ph = kind === "complement" ? h0 + 180 : h0 + 150 + rng.int(-20, 20);
      punch = solveForContrast(ph, rng.int(60, 92), bg, 4.5, accentDir, accentStartL);
    }

    // dim/faint: two mid-tones interpolated from ink toward bg (same semantics as
    // the presets — secondary and low-emphasis tones).
    const dim = mixHex(ink, bg, 0.45);
    const faint = mixHex(ink, bg, 0.78);

    const id = "gen-" + hashString(`${seed}:${kind}:${count}`).toString(16).slice(0, 4);
    const name = `GEN · ${kind} · ${count}`;
    return { id, name, bg, ink, dim, faint, punch, accents, harmony: kind, colorCount: count };
  }

  // Every palette exposes accents[]. Presets fall back to [punch] (empty when
  // punch duplicates ink), so downstream code can uniformly read palette.accents.
  function normalizePalette(palette) {
    if (Array.isArray(palette.accents)) return palette;
    const accents = palette.punch && palette.punch !== palette.ink ? [palette.punch] : [];
    return { ...palette, accents };
  }

  function append(parent, name, attrs = {}, textContent = null) {
    const node = document.createElementNS(NS, name);
    Object.entries(attrs).forEach(([key, value]) => {
      if (value !== null && value !== undefined) node.setAttribute(key, String(value));
    });
    if (textContent !== null && textContent !== undefined) node.textContent = textContent;
    parent.appendChild(node);
    return node;
  }

  function fontFor(value, requested) {
    if (CJK_RE.test(value)) return FONTS.cjk;
    return FONTS[requested] || FONTS.mono;
  }

  function estWidth(value, size, font, letterSpacing = 0) {
    return value.length * size * font.w + Math.max(0, value.length - 1) * letterSpacing;
  }

  // Shrinks to fit maxWidth instead of truncating; truncation only below minSize.
  function text(parent, value, x, y, size, options = {}) {
    let content = String(value);
    const font = fontFor(content, options.font);
    const letterSpacing = options.letterSpacing || 0;
    const minSize = options.minSize || 7;
    let finalSize = size;
    if (options.maxWidth) {
      const natural = estWidth(content, finalSize, font, letterSpacing);
      if (natural > options.maxWidth) {
        finalSize = Math.max(minSize, options.maxWidth / (content.length * font.w + Math.max(0, content.length - 1) * (letterSpacing / finalSize)));
      }
      if (estWidth(content, finalSize, font, letterSpacing) > options.maxWidth) {
        const maxChars = Math.max(2, Math.floor(options.maxWidth / (finalSize * font.w + letterSpacing)));
        content = content.slice(0, maxChars);
      }
    }
    append(
      parent,
      "text",
      {
        x: round(x),
        y: round(y),
        fill: options.fill || options.palette?.ink || "#111",
        "font-family": font.stack,
        "font-size": round(finalSize),
        "font-weight": options.weight || 500,
        "letter-spacing": letterSpacing || null,
        "text-anchor": options.anchor || null,
        opacity: options.opacity ?? 1,
      },
      content,
    );
    return round(finalSize);
  }

  // Letterspaces value evenly across exactly `width` — the reference "spread" line.
  function justified(parent, value, x, y, size, width, options = {}) {
    const content = String(value);
    const font = fontFor(content, options.font);
    const fitted = Math.min(size, width / Math.max(1, estWidth(content, 1, font) * 1.06));
    append(
      parent,
      "text",
      {
        x: round(x),
        y: round(y),
        fill: options.fill || options.palette?.ink || "#111",
        "font-family": font.stack,
        "font-size": round(fitted),
        "font-weight": options.weight || 500,
        textLength: round(width),
        lengthAdjust: "spacing",
        opacity: options.opacity ?? 1,
      },
      content,
    );
  }

  function slug(value) {
    return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "micrographic";
  }

  function code(rng, pattern = "LLL-0000-LL") {
    const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    const digits = "0123456789";
    return pattern.replace(/[L0]/g, (token) => {
      const source = token === "L" ? letters : digits;
      return source[rng.int(0, source.length - 1)];
    });
  }

  function hex(rng, len = 4) {
    const chars = "0123456789ABCDEF";
    let out = "";
    for (let i = 0; i < len; i += 1) out += chars[rng.int(0, 15)];
    return out;
  }

  // ---- copy generators -------------------------------------------------

  function makeSource(rng) {
    const base = `©${rng.pick(orgNames)} ${rng.pick(orgKinds)}`;
    return rng.chance(0.08) ? `${base} ${rng.pick(cjkTitles)}` : base;
  }

  function makeStatus(rng) {
    return maybeToken(makeStatusBase(rng));
  }

  function makeStatusBase(rng) {
    const roll = rng.next();
    if (roll < 0.3) return "INPUT VERIFIED / OUTPUT OK";
    if (roll < 0.52) return `ACCESS ${rng.pick(["GRANTED", "LOCKED", "PENDING"])}`;
    if (roll < 0.78) return `${rng.pick(statusVerbs)} // PORT ${rng.int(10, 999)}`;
    return `STATUS > ${rng.pick(statusStates)}`;
  }

  function makeBarTitle(rng) {
    return `${rng.pick(barPrefixes)} ${rng.pick(barKinds)}`;
  }

  function makeTitle(rng) {
    const roll = rng.next();
    if (roll < 0.22) return { value: String(rng.int(0, 999)).padStart(3, "0"), font: "mono" };
    if (roll < 0.32) return { value: rng.chance(0.5) ? "0079" : String(rng.int(100, 999)), font: "mono" };
    if (roll < 0.46) return { value: `0X${hex(rng, 2)}`, font: "mono" };
    if (roll < 0.54) return { value: `V${rng.int(1, 9)}`, font: "sans" };
    if (roll < 0.66) return { value: `${rng.pick(["CFG", "LOT", "CASE", "GEN", "QC", "REF", "FILE", "ROW"])} ${rng.int(1, 99)}`, font: "sans" };
    if (roll < 0.88) return { value: rng.pick(wordTitles), font: "sans" };
    return { value: rng.pick(cjkTitles), font: "cjk" };
  }

  function makeBadge(rng) {
    return rng.pick([
      `BUILD ${String(rng.int(1, 999)).padStart(3, "0")}`,
      `REV ${code(rng, "L")}`,
      `V${rng.int(1, 4)}.${rng.int(0, 9)}`,
      `Y ${rng.int(2024, 2027)}`,
      "TOOLS",
      "TXT2IMG",
    ]);
  }

  function makeMetric(rng) {
    return rng.pick([
      () => `FREQ ${rng.int(30, 460)}HZ`,
      () => `LOSS ${rng.int(0, 9)}.${rng.int(0, 9)}%`,
      () => `LOAD ${rng.int(1, 99)}%`,
      () => `TEMP ${rng.int(18, 99)}°C`,
      () => `VOLT ${rng.int(1, 12)}.${rng.int(0, 9)}V`,
      () => `LAT ${rng.int(4, 99)}MS`,
      () => `POWER ${rng.int(1, 99)}%`,
    ])();
  }

  function makeDataLine(rng) {
    return maybeToken(makeDataLineBase(rng));
  }

  function makeDataLineBase(rng) {
    return rng.pick([
      () => makeMetric(rng),
      () => `SN ${code(rng, "LLLL-0000-LLL")}`,
      () => `BADGE ${code(rng, "LLL-00-LLLL")}`,
      () => `CODE 0X${hex(rng, 4)}`,
      () => `REF ${code(rng, "LL000")}`,
      () => `DATA.${rng.int(100, 999)}.XML`,
      () => `LOG_${rng.int(100000, 999999)}.TXT`,
      () => `${rng.pick(["MOD", "BAY", "DIV", "ROW", "BIN", "DEPOT", "STACK", "SAT", "SECTOR", "NODE", "DOCK", "PLANT", "STUDIO"])} ${rng.int(1, 99)}`,
      () => `ID ${hex(rng, 2)}-${code(rng, "L0")}`,
      () => `STATUS > ${rng.pick(statusStates)}`,
    ])();
  }

  function makeTriplet(rng) {
    const part = () => `${rng.int(1, 199)}.${String(rng.int(0, 99)).padStart(2, "0")}`;
    return `${part()} / ${part()} / ${part()}`;
  }

  function getEasterEgg(seed) {
    const normalized = seed.toLowerCase();
    if (normalized.includes("cargo")) return { title: { value: "CARGO BAY", font: "sans" }, status: "MANIFEST FOUND // PORT 193", note: "CARGO SUB" };
    if (normalized.includes("claude")) return { title: { value: "CLAUDE ASSIST", font: "sans" }, status: "RULE SET VERIFIED", note: "HELPER TRACE" };
    if (normalized.includes("omgg") || normalized.includes("omg")) return { title: { value: "OMGG", font: "sans" }, status: "SIGNAL BOOSTED", note: "LUCKY LOOP" };
    if (normalized.includes("0079")) return { title: { value: "0079", font: "mono" }, status: "INDEX LOCKED", note: "REPEATABLE INDEX" };
    return null;
  }

  function randomSeed() {
    const prefix = ["AX", "CB", "SYS", "FEED", "LOT", "VTR", "PORT", "CARGO"][Math.floor(Math.random() * 8)];
    return `${prefix}-${Date.now().toString(36).slice(-5)}-${Math.floor(Math.random() * 9999).toString().padStart(4, "0")}`;
  }

  // ---- line + shape primitives ------------------------------------------

  function strokeBase(palette, width = 1.2, opacity = 1) {
    return {
      stroke: palette.ink,
      "stroke-width": width,
      "stroke-linecap": "square",
      "stroke-linejoin": "miter",
      fill: "none",
      opacity,
    };
  }

  function roughLine(parent, x1, y1, x2, y2, ctx, options = {}) {
    const { rng, palette, jitter } = ctx;
    const drift = Math.max(0, options.drift ?? jitter * 0.08);
    // always consume 4 draws so the jitter slider never re-rolls the composition
    const dx1 = rng.float(-1, 1) * drift;
    const dy1 = rng.float(-1, 1) * drift;
    const dx2 = rng.float(-1, 1) * drift;
    const dy2 = rng.float(-1, 1) * drift;
    return append(parent, "path", {
      d: `M${round(x1 + dx1)} ${round(y1 + dy1)} L${round(x2 + dx2)} ${round(y2 + dy2)}`,
      ...strokeBase(palette, options.width || 1.1, options.opacity ?? 1),
      stroke: options.stroke || palette.ink,
      "stroke-dasharray": options.dash || null,
    });
  }

  function roughRect(parent, x, y, width, height, ctx, options = {}) {
    if (options.fill) {
      append(parent, "rect", { x, y, width, height, fill: options.fill, opacity: options.fillOpacity ?? 1 });
    }
    roughLine(parent, x, y, x + width, y, ctx, options);
    roughLine(parent, x + width, y, x + width, y + height, ctx, options);
    roughLine(parent, x + width, y + height, x, y + height, ctx, options);
    roughLine(parent, x, y + height, x, y, ctx, options);
  }

  function cornerBrackets(parent, x, y, width, height, length, ctx, options = {}) {
    const w = options.width || 1.5;
    [
      [x, y, x + length, y], [x, y, x, y + length],
      [x + width, y, x + width - length, y], [x + width, y, x + width, y + length],
      [x, y + height, x + length, y + height], [x, y + height, x, y + height - length],
      [x + width, y + height, x + width - length, y + height], [x + width, y + height, x + width, y + height - length],
    ].forEach(([x1, y1, x2, y2]) => roughLine(parent, x1, y1, x2, y2, ctx, { width: w, opacity: options.opacity ?? 1 }));
  }

  // Dashed rule with vertical tick terminators: |--------------------|
  function dashRule(parent, x, y, width, ctx, options = {}) {
    roughLine(parent, x, y - 4, x, y + 4, ctx, { width: 1, opacity: options.opacity ?? 0.95 });
    roughLine(parent, x + width, y - 4, x + width, y + 4, ctx, { width: 1, opacity: options.opacity ?? 0.95 });
    append(parent, "path", {
      d: `M${round(x + 3)} ${round(y)} H${round(x + width - 3)}`,
      stroke: ctx.palette.ink,
      "stroke-width": options.width || 1,
      "stroke-dasharray": "4 4",
      fill: "none",
      opacity: options.opacity ?? 0.95,
    });
  }

  // Measurement arrow: |<-------- LABEL 92% -------->|
  function dimension(parent, x, y, width, label, ctx, options = {}) {
    const { palette } = ctx;
    const size = options.size || 9.5;
    const font = FONTS.mono;
    const labelW = estWidth(label, size, font) + 14;
    const mid = x + width / 2;
    const lineY = y;
    roughLine(parent, x, lineY - 5, x, lineY + 5, ctx, { width: 1, opacity: 0.95 });
    roughLine(parent, x + width, lineY - 5, x + width, lineY + 5, ctx, { width: 1, opacity: 0.95 });
    roughLine(parent, x + 1, lineY, mid - labelW / 2, lineY, ctx, { width: 1, opacity: 0.95 });
    roughLine(parent, mid + labelW / 2, lineY, x + width - 1, lineY, ctx, { width: 1, opacity: 0.95 });
    // arrowheads pointing outward at both ends
    roughLine(parent, x + 1, lineY, x + 7, lineY - 3.5, ctx, { width: 1, opacity: 0.95 });
    roughLine(parent, x + 1, lineY, x + 7, lineY + 3.5, ctx, { width: 1, opacity: 0.95 });
    roughLine(parent, x + width - 1, lineY, x + width - 7, lineY - 3.5, ctx, { width: 1, opacity: 0.95 });
    roughLine(parent, x + width - 1, lineY, x + width - 7, lineY + 3.5, ctx, { width: 1, opacity: 0.95 });
    text(parent, label, mid, lineY + size * 0.34, size, { palette, anchor: "middle", maxWidth: width * 0.6 });
    return 14;
  }

  // Reversed bar: solid strip with spread text inside.
  function titleBar(parent, label, x, y, width, ctx, options = {}) {
    const { palette } = ctx;
    const height = options.height || 19;
    const inset = 8;
    if (options.outline) {
      roughRect(parent, x, y, width, height, ctx, { width: 1.1 });
      justified(parent, label, x + inset, y + height - 5.5, options.size || 10, width - inset * 2, { palette, weight: 700 });
    } else {
      append(parent, "rect", { x: round(x), y: round(y), width: round(width), height, fill: options.fill || palette.ink });
      justified(parent, label, x + inset, y + height - 5.5, options.size || 10, width - inset * 2, { fill: options.textFill || palette.bg, weight: 700 });
    }
    return height;
  }

  function badge(parent, label, x, y, ctx, options = {}) {
    const { palette } = ctx;
    const size = options.size || 8.5;
    const padX = 6;
    const width = Math.ceil(estWidth(label, size, FONTS.mono)) + padX * 2;
    const height = Math.round(size + 7);
    const bx = options.alignRight ? x - width : x;
    if (options.solid) {
      // options.fill lets callers tint a solid badge with an accent; bg text on
      // an accent stays legible because accents are >= 4.5:1 against bg.
      append(parent, "rect", { x: round(bx), y: round(y), width, height, fill: options.fill || palette.ink });
      text(parent, label, bx + width / 2, y + height - 4.5, size, { fill: palette.bg, weight: 700, anchor: "middle" });
    } else {
      append(parent, "rect", {
        x: round(bx), y: round(y), width, height,
        rx: height / 2, ry: height / 2,
        fill: "none", stroke: palette.ink, "stroke-width": 1.05,
      });
      text(parent, label, bx + width / 2, y + height - 4.5, size, { palette, weight: 700, anchor: "middle" });
    }
    return { width, height };
  }

  function pillChain(parent, labels, x, y, ctx, options = {}) {
    const { palette } = ctx;
    let cursor = x;
    labels.forEach((label, index) => {
      const { width } = badge(parent, label, cursor, y, ctx, {
        size: options.size || 8.5,
        solid: options.solid && index === 0,
        fill: index === 0 ? options.accentFill || null : null,
      });
      cursor += width;
      if (index < labels.length - 1) {
        text(parent, "/", cursor + 4, y + 11, 9, { palette });
        cursor += 13;
      }
    });
    return cursor - x;
  }

  // ---- glyph library -----------------------------------------------------

  function drawGlyph(parent, type, x, y, size, ctx, options = {}) {
    const { palette } = ctx;
    const stroke = options.stroke || palette.ink;
    const w = options.width || 1.2;
    const opacity = options.opacity ?? 1;
    const attrs = { ...strokeBase(palette, w, opacity), stroke };
    const half = size / 2;
    const cx = x + half;
    const cy = y + half;
    const line = (x1, y1, x2, y2) => roughLine(parent, x1, y1, x2, y2, ctx, { stroke, width: w, opacity });

    switch (type) {
      case "crosshair":
        append(parent, "circle", { cx, cy, r: half * 0.42, ...attrs });
        line(cx - half * 0.82, cy, cx + half * 0.82, cy);
        line(cx, cy - half * 0.82, cx, cy + half * 0.82);
        return;
      case "target":
        append(parent, "circle", { cx, cy, r: half * 0.72, ...attrs });
        append(parent, "circle", { cx, cy, r: half * 0.38, ...attrs });
        append(parent, "circle", { cx, cy, r: half * 0.09, fill: stroke, opacity });
        return;
      case "roundel":
        append(parent, "circle", { cx, cy, r: half * 0.72, ...attrs });
        append(parent, "circle", { cx, cy, r: half * 0.3, ...attrs });
        line(cx - half * 0.95, cy, cx - half * 0.5, cy);
        line(cx + half * 0.5, cy, cx + half * 0.95, cy);
        return;
      case "sun": {
        append(parent, "circle", { cx, cy, r: half * 0.2, ...attrs });
        for (let i = 0; i < 12; i += 1) {
          const a = (Math.PI * 2 * i) / 12;
          line(cx + Math.cos(a) * half * 0.38, cy + Math.sin(a) * half * 0.38, cx + Math.cos(a) * half * 0.8, cy + Math.sin(a) * half * 0.8);
        }
        return;
      }
      case "sunburst": {
        const py = y + size * 0.82;
        for (let i = 0; i <= 8; i += 1) {
          const a = Math.PI + (Math.PI * i) / 8;
          line(cx + Math.cos(a) * half * 0.22, py + Math.sin(a) * half * 0.22, cx + Math.cos(a) * half * 0.95, py + Math.sin(a) * half * 0.95);
        }
        return;
      }
      case "diamond":
        append(parent, "path", { d: `M${cx} ${y + size * 0.1} L${x + size * 0.9} ${cy} L${cx} ${y + size * 0.9} L${x + size * 0.1} ${cy} Z`, ...attrs });
        append(parent, "circle", { cx, cy, r: size * 0.07, fill: stroke, opacity });
        return;
      case "boxx":
        roughRect(parent, x + size * 0.16, y + size * 0.16, size * 0.68, size * 0.68, ctx, { stroke, width: w, opacity });
        line(x + size * 0.2, y + size * 0.2, x + size * 0.8, y + size * 0.8);
        line(x + size * 0.8, y + size * 0.2, x + size * 0.2, y + size * 0.8);
        return;
      case "globe":
        append(parent, "circle", { cx, cy, r: half * 0.72, ...attrs });
        line(cx - half * 0.72, cy, cx + half * 0.72, cy);
        line(cx, cy - half * 0.72, cx, cy + half * 0.72);
        append(parent, "ellipse", { cx, cy, rx: half * 0.3, ry: half * 0.72, ...attrs });
        return;
      case "db":
        append(parent, "ellipse", { cx, cy: y + size * 0.26, rx: half * 0.62, ry: size * 0.13, ...attrs });
        line(cx - half * 0.62, y + size * 0.26, cx - half * 0.62, y + size * 0.74);
        line(cx + half * 0.62, y + size * 0.26, cx + half * 0.62, y + size * 0.74);
        append(parent, "path", { d: `M${round(cx - half * 0.62)} ${round(y + size * 0.74)} A ${round(half * 0.62)} ${round(size * 0.13)} 0 0 0 ${round(cx + half * 0.62)} ${round(y + size * 0.74)}`, ...attrs });
        append(parent, "path", { d: `M${round(cx - half * 0.62)} ${round(y + size * 0.5)} A ${round(half * 0.62)} ${round(size * 0.13)} 0 0 0 ${round(cx + half * 0.62)} ${round(y + size * 0.5)}`, ...attrs });
        return;
      case "octagon":
      case "hexagon": {
        const sides = type === "octagon" ? 8 : 6;
        const r = half * 0.74;
        const pts = [];
        for (let i = 0; i < sides; i += 1) {
          const a = (Math.PI * 2 * i) / sides - Math.PI / sides;
          pts.push(`${round(cx + Math.cos(a) * r)} ${round(cy + Math.sin(a) * r)}`);
        }
        append(parent, "path", { d: `M${pts.join(" L")} Z`, ...attrs });
        if (type === "octagon") append(parent, "circle", { cx, cy, r: half * 0.2, ...attrs });
        return;
      }
      case "star":
        for (let i = 0; i < 8; i += 1) {
          const a = (Math.PI * i) / 4;
          line(cx - Math.cos(a) * half * 0.72, cy - Math.sin(a) * half * 0.72, cx + Math.cos(a) * half * 0.72, cy + Math.sin(a) * half * 0.72);
        }
        return;
      case "bolt":
        append(parent, "path", {
          d: `M${round(cx + size * 0.12)} ${round(y + size * 0.06)} L${round(cx - size * 0.16)} ${round(cy + size * 0.04)} L${round(cx + size * 0.02)} ${round(cy + size * 0.04)} L${round(cx - size * 0.12)} ${round(y + size * 0.94)}`,
          ...attrs,
        });
        return;
      case "arrowbox":
        roughRect(parent, x + size * 0.14, y + size * 0.14, size * 0.72, size * 0.72, ctx, { stroke, width: w, opacity });
        line(x + size * 0.3, cy, x + size * 0.68, cy);
        line(x + size * 0.68, cy, x + size * 0.54, cy - size * 0.13);
        line(x + size * 0.68, cy, x + size * 0.54, cy + size * 0.13);
        return;
      case "chevrons":
        line(x + size * 0.16, y + size * 0.2, x + size * 0.46, cy);
        line(x + size * 0.46, cy, x + size * 0.16, y + size * 0.8);
        line(x + size * 0.5, y + size * 0.2, x + size * 0.8, cy);
        line(x + size * 0.8, cy, x + size * 0.5, y + size * 0.8);
        return;
      case "hatch": {
        const step = size / 5;
        for (let i = 1; i <= 4; i += 1) {
          line(x + i * step, y + size, x + size, y + i * step);
          line(x, y + i * step, x + i * step, y);
        }
        return;
      }
      case "warning":
        append(parent, "path", { d: `M${cx} ${y + size * 0.1} L${x + size * 0.92} ${y + size * 0.88} L${x + size * 0.08} ${y + size * 0.88} Z`, ...attrs });
        text(parent, "!", cx, y + size * 0.78, size * 0.44, { fill: stroke, weight: 800, anchor: "middle" });
        return;
      case "dotgrid":
        for (let r = 0; r < 4; r += 1) {
          for (let c = 0; c < 4; c += 1) {
            append(parent, "rect", { x: round(x + c * (size / 4)), y: round(y + r * (size / 4)), width: 1.4, height: 1.4, fill: stroke, opacity });
          }
        }
        return;
      default:
        text(parent, "+", cx, y + size * 0.8, size, { fill: stroke, weight: 300, anchor: "middle" });
    }
  }

  // ---- data widgets ------------------------------------------------------

  function drawBarcode(parent, x, y, width, height, ctx, options = {}) {
    const { rng, palette } = ctx;
    const group = append(parent, "g", { opacity: options.opacity ?? 1 });
    let cursor = x;
    while (cursor < x + width) {
      const barWidth = rng.pick([1.2, 1.8, 2.4, 3.2, 4.6, 6.2]);
      if (rng.chance(0.72)) {
        append(group, "rect", {
          x: round(cursor),
          y: round(y),
          width: round(Math.min(barWidth, x + width - cursor)),
          height: round(height * rng.float(0.78, 1)),
          fill: palette.ink,
        });
      }
      cursor += barWidth + rng.pick([1.2, 1.6, 2.2, 3.2]);
    }
    if (options.digits !== false) {
      text(parent, `${rng.int(1000, 9999)} ${rng.int(10000, 99999)}`, x, y + height + 12, 9.5, { palette, maxWidth: width, opacity: 0.92 });
      return height + 16;
    }
    return height;
  }

  function drawQr(parent, x, y, size, ctx, options = {}) {
    const { rng, palette } = ctx;
    const group = append(parent, "g", { opacity: options.opacity ?? 1 });
    const cells = options.cells || rng.pick([15, 17, 19]);
    const unit = size / cells;
    const dm = options.datamatrix;
    if (!dm) {
      const finder = (fx, fy) => {
        append(group, "rect", { x: round(x + fx * unit), y: round(y + fy * unit), width: round(unit * 4), height: round(unit * 4), fill: palette.ink });
        append(group, "rect", { x: round(x + (fx + 1) * unit), y: round(y + (fy + 1) * unit), width: round(unit * 2), height: round(unit * 2), fill: palette.bg });
        append(group, "rect", { x: round(x + (fx + 1.6) * unit), y: round(y + (fy + 1.6) * unit), width: round(unit * 0.8), height: round(unit * 0.8), fill: palette.ink });
      };
      finder(0, 0);
      finder(cells - 4, 0);
      finder(0, cells - 4);
    }
    for (let row = 0; row < cells; row += 1) {
      for (let col = 0; col < cells; col += 1) {
        const inFinder = !dm && ((col < 4 && row < 4) || (col >= cells - 4 && row < 4) || (col < 4 && row >= cells - 4));
        if (!inFinder && rng.chance(dm ? 0.46 : 0.4)) {
          append(group, "rect", {
            x: round(x + col * unit),
            y: round(y + row * unit),
            width: Math.ceil(unit * 0.92),
            height: Math.ceil(unit * 0.92),
            fill: palette.ink,
          });
        }
      }
    }
  }

  function drawRuler(parent, x, y, width, ctx, options = {}) {
    const { palette, rng } = ctx;
    const ticks = options.ticks || rng.int(30, 52);
    roughLine(parent, x, y, x + width, y, ctx, { width: options.width || 1.1, opacity: options.opacity ?? 1 });
    for (let i = 0; i <= ticks; i += 1) {
      const tx = x + (width * i) / ticks;
      const h = i % 5 === 0 ? 12 : i % 2 === 0 ? 8 : 5;
      roughLine(parent, tx, y, tx, y - h, ctx, { width: 0.9, opacity: options.opacity ?? 1, stroke: palette.ink });
    }
    return 14;
  }

  function drawChart(parent, x, y, width, height, ctx, options = {}) {
    const { rng, palette } = ctx;
    const rows = options.rows || 4;
    const group = append(parent, "g", { opacity: options.opacity ?? 1 });
    for (let i = 1; i < rows; i += 1) {
      const gy = y + (height * i) / rows;
      append(group, "path", {
        d: `M${round(x)} ${round(gy)} H${round(x + width)}`,
        stroke: palette.ink,
        "stroke-width": 0.8,
        "stroke-dasharray": "1 5",
        fill: "none",
        opacity: 0.55,
      });
    }
    roughLine(group, x, y + height, x + width, y + height, ctx, { width: 1, opacity: 0.9 });
    roughLine(group, x, y, x, y + height, ctx, { width: 1, opacity: 0.9 });

    const pointCount = options.points || rng.int(7, 12);
    const points = [];
    for (let i = 0; i < pointCount; i += 1) {
      const px = x + (width * i) / (pointCount - 1);
      const wave = Math.sin(i * rng.float(0.7, 1.4) + rng.float(0, Math.PI));
      const py = y + height * (0.5 + wave * 0.28 + rng.float(-0.16, 0.16));
      points.push([round(px), round(Math.max(y + 4, Math.min(y + height - 4, py)))]);
    }
    // occasional accent trace on the primary line; the second (faint) line and
    // all axes/gridlines stay ink so the chart reads as one instrument.
    const lineAccent = pickAccent(ctx); // always one draw
    const useLineAccent = rng.chance(0.18) && palette.ink !== lineAccent;
    append(group, "path", {
      d: points.map((point, index) => `${index === 0 ? "M" : "L"}${point[0]} ${point[1]}`).join(" "),
      stroke: options.stroke || (useLineAccent ? lineAccent : palette.ink),
      "stroke-width": options.lineWidth || 1.35,
      fill: "none",
    });
    if (options.secondLine) {
      const pointsB = points.map(([px, py], index) => [px, round(Math.max(y + 3, Math.min(y + height - 3, y + height - (py - y) + Math.sin(index) * 8)))]);
      append(group, "path", {
        d: pointsB.map((point, index) => `${index === 0 ? "M" : "L"}${point[0]} ${point[1]}`).join(" "),
        stroke: palette.ink,
        "stroke-width": 0.95,
        fill: "none",
        opacity: 0.55,
      });
    }
    return height;
  }

  function drawTable(parent, x, y, width, rows, ctx, options = {}) {
    const { rng, palette } = ctx;
    const rowH = options.rowH || 15;
    const height = rows * rowH;
    const colSplit = x + width * rng.float(0.44, 0.56);
    roughRect(parent, x, y, width, height, ctx, { width: 1, opacity: options.opacity ?? 1 });
    roughLine(parent, colSplit, y, colSplit, y + height, ctx, { width: 0.9, opacity: 0.85 });
    for (let i = 1; i < rows; i += 1) {
      roughLine(parent, x, y + i * rowH, x + width, y + i * rowH, ctx, { width: 0.85, opacity: 0.8 });
    }
    for (let i = 0; i < rows; i += 1) {
      const rowY = y + i * rowH + rowH - 4;
      text(parent, `${rng.pick(["SKU", "REV", "QC", "LOT", "CFG", "CAM", "SDI", "FEED", "GEN", "TEST", "FILE", "DOC", "VTR", "UNIT", "SPEC"])} ${code(rng, "L0")}`, x + 6, rowY, 8.5, { palette, maxWidth: colSplit - x - 10 });
      text(parent, makeMetric(rng), colSplit + 6, rowY, 8.5, { palette, maxWidth: x + width - colSplit - 10 });
    }
    return height;
  }

  function drawMicroDots(parent, x, y, columns, rows, ctx, options = {}) {
    const { rng, palette } = ctx;
    const gap = options.gap || 5;
    const size = options.size || 1.4;
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < columns; col += 1) {
        if (rng.chance(options.probability || 0.66)) {
          append(parent, "rect", {
            x: round(x + col * gap),
            y: round(y + row * gap),
            width: size,
            height: size,
            fill: palette.ink,
            opacity: options.opacity ?? 0.9,
          });
        }
      }
    }
    return rows * gap;
  }

  function glyphRow(parent, x, y, width, size, count, ctx, options = {}) {
    const { rng } = ctx;
    for (let i = 0; i < count; i += 1) {
      const gx = count === 1 ? x : x + (width - size) * (i / (count - 1));
      drawGlyph(parent, rng.pick(options.set || glyphKinds), gx, y, size, ctx, { width: options.strokeWidth || 1.15 });
    }
    return size;
  }

  // Pick one accent color for a small "punch" detail. Consumes EXACTLY one rng
  // draw for ANY palette (empty accents fall back to punch), so changing
  // colorCount only swaps which accent is used and never shifts the
  // composition's draw sequence. Callers still gate usage with their own roll.
  function pickAccent(ctx) {
    const list = ctx.palette.accents;
    const pool = list && list.length ? list : [ctx.palette.punch];
    return ctx.rng.pick(pool);
  }

  // ---- module composer (boards) -------------------------------------------

  function drawModule(parent, box, ctx, index) {
    const { rng, easter } = ctx;
    // rare accent module: whole module recolored to a single accent hue. Body
    // stays monochrome; only this occasional block picks up an accent.
    const accentColor = pickAccent(ctx); // always exactly one draw
    const accent = rng.chance(0.1) && ctx.palette.ink !== accentColor;
    const palette = accent
      ? { ...ctx.palette, ink: accentColor, dim: accentColor, faint: accentColor }
      : ctx.palette;
    const mctx = { ...ctx, palette };
    const group = append(parent, "g", { "data-module": index });

    // proportional breathing room: scales with the module's smaller side
    const pad = Math.max(8, Math.min(15, Math.min(box.width, box.height) * 0.09));
    const x0 = box.x + pad;
    const w = box.width - pad * 2;
    const bottom = box.y + box.height - pad;
    let y = box.y + pad;

    if (box.framed) {
      roughRect(group, box.x, box.y, box.width, box.height, mctx, { width: rng.float(0.95, 1.4), opacity: 0.95 });
    }

    // -- header
    const headerRoll = rng.next();
    if (headerRoll < 0.16 && w >= 120) {
      titleBar(group, makeBarTitle(rng), x0, y, w, mctx, { outline: rng.chance(0.4), height: 17, size: 9 });
      y += 24;
    } else if (headerRoll < 0.3 && w >= 110) {
      justified(group, rng.pick([`BADGE ${code(rng, "LLL-00-LLLL")}`, `SN ${code(rng, "LLLL-0000-LLL")}`, `CODE 0X${hex(rng, 4)}`, `REF ${code(rng, "LL0000")}`, `ID ${hex(rng, 2)} - ${hex(rng, 2)}`]), x0, y + 8, 8.5, w, { palette, weight: 600 });
      y += 15;
      roughLine(group, x0, y, x0 + w, y, mctx, { width: 0.9, opacity: 0.85 });
      y += 8;
    } else {
      const hasGlyph = rng.chance(0.55);
      const glyphSpace = hasGlyph ? 17 : 0;
      if (hasGlyph) drawGlyph(group, rng.pick(glyphKinds), x0, y - 1, 12, mctx, { width: 1.05 });
      const showBadge = rng.chance(0.68) && w >= 130;
      text(group, makeSource(rng), x0 + glyphSpace, y + 9, 8.5, { palette, weight: 700, maxWidth: w - glyphSpace - (showBadge ? 62 : 0) });
      if (showBadge) {
        const badgeLabel = makeBadge(rng);
        const solidBadge = rng.chance(0.45);
        const badgeAccent = pickAccent(mctx); // always one draw, keeps composition stable
        const useBadgeAccent = solidBadge && rng.chance(0.35) && mctx.palette.ink !== badgeAccent;
        badge(group, badgeLabel, x0 + w, y - 2, mctx, {
          solid: solidBadge,
          alignRight: true,
          size: 7.5,
          fill: useBadgeAccent ? badgeAccent : null,
        });
      }
      y += 18;
      if (rng.chance(0.3)) {
        dashRule(group, x0, y, w, mctx, { opacity: 0.85 });
        y += 9;
      }
    }

    const isHero = index === ctx.heroIndex;

    // -- spread status
    if (w >= 96 && bottom - y > 26 && rng.chance(0.82)) {
      const status = isHero && easter ? easter.status : makeStatus(rng);
      justified(group, status, x0, y + 8, 8.2, w, { palette, opacity: 0.92 });
      y += 16;
    }

    // -- title
    const isStrip = box.height < 88;
    if (!isStrip || rng.chance(0.5)) {
      // always roll so typing hero text never re-rolls the composition
      const rolled = makeTitle(rng);
      const title = isHero && ctx.heroTitle ? ctx.heroTitle : rolled;
      const font = fontFor(title.value, title.font);
      const room = bottom - y;
      let size = Math.min(
        room * (box.height > 190 ? 0.42 : 0.6),
        (w * 0.94) / (title.value.length * font.w),
        box.height > 190 ? 64 : 46,
      );
      if (size >= 17) {
        y += size;
        text(group, title.value, x0, y, size, { palette, font: title.font, weight: title.font === "mono" ? 800 : 750, maxWidth: w * 0.96, minSize: 15 });
        // occasional CJK sub-line right under the title
        if (rng.chance(0.14) && bottom - y > 26) {
          y += 15;
          text(group, rng.pick(cjkSubs), x0, y, 10.5, { palette, opacity: 0.92 });
        }
        // trailing gap grows with title size so payloads never hug the baseline
        y += Math.max(9, size * 0.12);
      }
    }

    // -- payloads (flow, no overlap)
    let payloadCount = 0;
    while (payloadCount < 2) {
      const remaining = bottom - y;
      if (remaining < 14) break;
      const menu = [];
      if (remaining >= 56 && w >= 120) menu.push("chart", "chart");
      if (remaining >= 42 && w >= 86) menu.push("barcode", "barcode");
      if (remaining >= 60 && w >= 130) menu.push("table", "table");
      if (remaining >= 62 && w >= 170) menu.push("qrside");
      if (remaining >= 42 && w >= 140) menu.push("dmside");
      if (remaining >= 17) menu.push("ruler", "ruler");
      if (remaining >= 20 && w >= 110) menu.push("dimension", "dimension");
      if (remaining >= 17 && w >= 100) menu.push("pills");
      if (remaining >= 28) menu.push("specs", "specs");
      if (remaining >= 22 && w >= 90) menu.push("glyphrow");
      if (remaining >= 24) menu.push("dots");
      if (!menu.length) break;
      const type = rng.pick(menu);
      y += drawPayload(group, type, x0, y, w, remaining, mctx) + 8;
      payloadCount += 1;
      if (rng.chance(0.4)) break;
    }

    // -- bottom anchor
    const tail = bottom - y;
    if (tail >= 13 && (tail > 40 || rng.chance(0.7))) {
      if (tail >= 18 && rng.chance(0.35)) {
        drawRuler(group, x0, bottom, w, mctx, { ticks: rng.int(22, 46), opacity: 0.9 });
      } else {
        text(group, makeDataLine(rng), x0, bottom - 2, 8.5, { palette, maxWidth: w, opacity: 0.94 });
        if (isHero && easter) {
          text(group, easter.note, x0 + w, bottom - 2, 7.5, { palette, anchor: "end", opacity: 0.7, maxWidth: w * 0.45 });
        }
      }
    }
  }

  function drawPayload(group, type, x, y, w, remaining, mctx) {
    const { rng, palette } = mctx;
    switch (type) {
      case "chart":
        return drawChart(group, x, y + 2, w, Math.min(remaining - 6, rng.int(42, 78)), mctx, { secondLine: rng.chance(0.3) }) + 2;
      case "barcode":
        return drawBarcode(group, x, y + 2, w * rng.float(0.72, 1), Math.min(30, remaining - 16), mctx) + 2;
      case "table":
        return drawTable(group, x, y + 2, w, Math.min(6, Math.max(3, Math.floor((remaining - 6) / 15))), mctx) + 2;
      case "qrside": {
        const size = Math.min(76, remaining - 4, w * 0.38);
        drawQr(group, x, y + 2, size, mctx);
        const lines = [`REF ${code(rng, "LL000")}`, `SN ${code(rng, "LLLL-0000-LL")}`, makeStatus(rng)];
        lines.slice(0, Math.max(2, Math.floor(size / 18))).forEach((line, i) => {
          text(group, line, x + size + 12, y + 14 + i * 15, 9, { palette, maxWidth: w - size - 14 });
        });
        return size + 2;
      }
      case "dmside": {
        const size = Math.min(44, remaining - 2);
        drawQr(group, x, y + 2, size, mctx, { datamatrix: true, cells: 11 });
        [`${rng.pick(["LOT", "PART", "CASE", "CH"])} ${code(rng, "L0")}`, `CODE 0X${hex(rng, 4)}`, makeStatus(rng)].slice(0, Math.floor(size / 14)).forEach((line, i) => {
          text(group, line, x + size + 10, y + 12 + i * 13, 8.5, { palette, maxWidth: w - size - 12 });
        });
        return size + 2;
      }
      case "ruler":
        return drawRuler(group, x, y + 13, w, mctx, { ticks: rng.int(24, 50) });
      case "dimension":
        return dimension(group, x, y + 8, w, makeMetric(rng), mctx);
      case "pills":
        pillChain(group, [makeBadge(rng), makeBadge(rng)].concat(rng.chance(0.4) ? [makeBadge(rng)] : []), x, y + 2, mctx, { size: 8 });
        return 18;
      case "specs": {
        const count = Math.min(4, Math.max(2, Math.floor((remaining - 2) / 13)));
        for (let i = 0; i < count; i += 1) {
          text(group, i === 0 && rng.chance(0.35) ? makeTriplet(rng) : makeDataLine(rng), x, y + 10 + i * 13, 8.5, { palette, maxWidth: w, opacity: 0.95 });
        }
        return count * 13 + 2;
      }
      case "glyphrow":
        return glyphRow(group, x, y + 3, Math.min(w, 190), Math.min(20, remaining - 4), Math.max(2, Math.min(5, Math.floor(w / 42))), mctx) + 4;
      case "dots":
        return drawMicroDots(group, x, y + 4, Math.min(10, Math.floor(w / 5.4)), Math.max(3, Math.min(7, Math.floor((remaining - 6) / 5.4))), mctx, { gap: 5.4, probability: 0.62 }) + 4;
      default:
        return 0;
    }
  }

  // ---- board: masonry columns ---------------------------------------------

  function layoutColumns(ctx) {
    const { rng, density } = ctx;
    const margin = 48;
    const gutter = rng.pick([16, 18, 20]);
    const cols = Math.min(6, 3 + Math.floor((density - 1) / 3));
    const innerW = 1080 - margin * 2;
    const colW = (innerW - gutter * (cols - 1)) / cols;
    const maxY = 1080 - margin;
    const heights = Array(cols).fill(margin);
    const blocks = [];
    let guard = 0;

    while (guard < 400) {
      guard += 1;
      let c = 0;
      for (let i = 1; i < cols; i += 1) if (heights[i] < heights[c] - 1) c = i;
      if (heights[c] >= maxY - 54) break;

      let span = 1;
      if (c < cols - 1 && Math.abs(heights[c + 1] - heights[c]) < 24 && rng.chance(0.22)) span = 2;
      const yTop = span === 2 ? Math.max(heights[c], heights[c + 1]) : heights[c];
      const remaining = maxY - yTop;

      const roll = rng.next();
      let h = roll < 0.2 ? rng.int(56, 84) : roll < 0.74 ? rng.int(96, 172) : rng.int(184, 288);
      h = Math.round(h * (1.14 - density * 0.042));
      h = Math.max(52, Math.min(h, remaining));
      if (remaining - h < 60) h = remaining;

      blocks.push({
        x: margin + c * (colW + gutter),
        y: yTop,
        width: colW * span + gutter * (span - 1),
        height: h,
        framed: rng.chance(h < 90 ? 0.2 : 0.34),
      });
      const newHeight = yTop + h + gutter;
      heights[c] = newHeight;
      if (span === 2) heights[c + 1] = newHeight;
    }
    return blocks;
  }

  function renderBoard(parent, ctx) {
    const { rng, palette } = ctx;
    if ((palette.id === "paper" || palette.id === "mist" || palette.id === "olive") && rng.chance(0.55)) {
      roughRect(parent, 28, 28, 1024, 1024, ctx, { width: 1.2, opacity: 0.9 });
    }
    const blocks = layoutColumns(ctx);
    // hero text and easter eggs land on the largest module
    ctx.heroIndex = blocks.reduce((best, box, index) => {
      const area = box.width * box.height;
      return area > blocks[best].width * blocks[best].height ? index : best;
    }, 0);
    blocks.forEach((box, index) => drawModule(parent, box, ctx, index));
  }

  // ---- cards: sparse label archetypes ---------------------------------------

  function cardFooter(parent, x, w, y, ctx) {
    const { rng, palette } = ctx;
    roughLine(parent, x, y, x + w, y, ctx, { width: 1, opacity: 0.9 });
    text(parent, `©${rng.int(2024, 2027)}`, x, y + 16, 10.5, { palette });
    text(parent, rng.pick(footerRights), x + w, y + 16, 10.5, { palette, anchor: "end", maxWidth: w * 0.72 });
  }

  function cardHeader(parent, x, w, y, ctx, options = {}) {
    const { rng, palette, easter } = ctx;
    drawGlyph(parent, rng.pick(glyphKinds), x, y - 4, 16, ctx, { width: 1.15 });
    text(parent, makeSource(rng), x + 24, y + 9, 12, { palette, weight: 700, maxWidth: w * 0.6 });
    badge(parent, makeBadge(rng), x + w, y - 3, ctx, { solid: rng.chance(0.4), alignRight: true, size: 9 });
    return 18;
  }

  function renderCard(parent, ctx) {
    const { rng } = ctx;
    const archetype = rng.pick([
      "panel", "panel", "panel", "label", "label",
      "spec", "spec", "signal", "signal",
      "qr", "readout", "ruler", "mini",
    ]);
    parent.setAttribute("data-archetype", archetype);
    if (archetype === "panel") renderCardPanel(parent, ctx);
    else if (archetype === "label") renderCardLabel(parent, ctx);
    else if (archetype === "spec") renderCardSpec(parent, ctx);
    else if (archetype === "signal") renderCardSignal(parent, ctx);
    else if (archetype === "qr") renderCardQr(parent, ctx);
    else if (archetype === "readout") renderCardReadout(parent, ctx);
    else if (archetype === "ruler") renderCardRuler(parent, ctx);
    else renderCardMini(parent, ctx);
  }

  // Framed panel: full rect frame, big title, table/chart, dimension, footer.
  function renderCardPanel(parent, ctx) {
    const { rng, palette, easter } = ctx;
    const w = rng.int(640, 730);
    const h = rng.int(420, 505);
    const x = (1080 - w) / 2;
    const y = (1080 - h) / 2 + rng.int(-16, 16);
    const pad = rng.int(52, 62);
    const cx = x + pad;
    const cw = w - pad * 2;
    let cy = y + pad;

    roughRect(parent, x, y, w, h, ctx, { width: 1.25, opacity: 0.95 });

    if (rng.chance(0.4)) {
      justified(parent, `BADGE ${code(rng, "LLL-00-LLLL")}`, cx, cy + 4, 11, cw, { palette, weight: 600 });
      cy += 12;
      roughLine(parent, cx, cy, cx + cw, cy, ctx, { width: 0.95, opacity: 0.9 });
      cy += 20;
    } else {
      cardHeader(parent, cx, cw, cy, ctx);
      cy += 30;
    }

    const status = easter ? easter.status : makeStatus(ctx.rng);
    justified(parent, status, cx, cy + 4, 12, cw, { palette, opacity: 0.95 });
    cy += 18;

    const rolled = makeTitle(rng);
    const title = ctx.heroTitle || rolled;
    const font = fontFor(title.value, title.font);
    const titleSize = Math.min(96, (cw * 0.94) / (title.value.length * font.w), 110);
    cy += Math.max(46, titleSize);
    text(parent, title.value, cx, cy, Math.max(46, titleSize), { palette, font: title.font, weight: title.font === "mono" ? 800 : 750, maxWidth: cw * 0.96, minSize: 34 });
    cy += 14;

    if (rng.chance(0.45)) {
      text(parent, makeTriplet(rng), cx, cy + 10, 11.5, { palette });
      cy += 17;
      text(parent, makeDataLine(rng), cx, cy + 10, 11.5, { palette });
      cy += 22;
    } else if (rng.chance(0.5)) {
      dashRule(parent, cx, cy + 4, cw, ctx, { opacity: 0.9 });
      cy += 18;
      for (let i = 0; i < 2; i += 1) {
        text(parent, makeDataLine(rng), cx, cy + 8, 11.5, { palette });
        cy += 17;
      }
      cy += 4;
    }

    const footerY = y + h - pad - 20;
    const dimY = footerY - 28;
    const payloadRoom = dimY - cy - 16;
    if (payloadRoom > 46) {
      const pick = rng.next();
      if (pick < 0.34 && payloadRoom >= 60) {
        drawTable(parent, cx, cy, cw, Math.min(5, Math.max(3, Math.floor(payloadRoom / 17))), ctx, { rowH: 17 });
      } else if (pick < 0.62) {
        drawChart(parent, cx, cy, cw, Math.min(payloadRoom, rng.int(88, 128)), ctx, { points: rng.int(7, 11), secondLine: rng.chance(0.3) });
      } else if (pick < 0.82) {
        drawBarcode(parent, cx, cy + 4, cw * rng.float(0.72, 1), Math.min(50, payloadRoom - 18), ctx);
      } else {
        glyphRow(parent, cx, cy + 6, cw, Math.min(44, payloadRoom - 10), 4, ctx, { strokeWidth: 1.3 });
      }
    }

    dimension(parent, cx, dimY, cw, makeMetric(rng), ctx, { size: 10.5 });
    text(parent, makeDataLine(rng), cx, dimY + 16, 9.5, { palette, opacity: 0.92 });
    cardFooter(parent, cx, cw, footerY, ctx);
    if (easter) text(parent, easter.note, cx + cw, y + pad + 4, 8.5, { palette, anchor: "end", opacity: 0.6 });
  }

  // Corner-bracket label: big CJK/word title floating on empty ground.
  function renderCardLabel(parent, ctx) {
    const { rng, palette, easter } = ctx;
    const bw = rng.int(690, 724);
    const bh = rng.int(420, 480);
    const bx = (1080 - bw) / 2;
    const by = (1080 - bh) / 2 + rng.int(-12, 12);
    cornerBrackets(parent, bx, by, bw, bh, rng.int(30, 42), ctx, { width: 1.5 });

    const cx = bx + 60;
    const cw = bw - 120;
    let cy = by + 68;

    cardHeader(parent, cx, cw, cy, ctx);
    cy += 30;

    if (rng.chance(0.5)) {
      const decoSize = 30;
      const kinds = ["dotgrid", "diamond", "diamond", "hatch"];
      for (let i = 0; i < 4; i += 1) {
        drawGlyph(parent, kinds[rng.int(0, kinds.length - 1)], cx + (cw - decoSize) * (i / 3), cy, decoSize, ctx, { width: 1.15 });
      }
      cy += decoSize + 16;
    }

    const status = easter ? easter.status : makeStatus(rng);
    justified(parent, status, cx, cy + 4, 11, cw, { palette, opacity: 0.95 });
    cy += 14;

    const rolled = rng.chance(0.5) ? { value: rng.pick(cjkTitles), font: "cjk" } : makeTitle(rng);
    const title = ctx.heroTitle || rolled;
    const font = fontFor(title.value, title.font);
    const titleSize = Math.min(104, (cw * 0.94) / (title.value.length * font.w));
    cy += Math.max(56, titleSize);
    text(parent, title.value, cx, cy, Math.max(56, titleSize), { palette, font: title.font, weight: 750, maxWidth: cw * 0.96, minSize: 40 });
    cy += 24;

    if (rng.chance(0.55)) {
      dashRule(parent, cx, cy, cw, ctx, { opacity: 0.9 });
    } else {
      dimension(parent, cx, cy, cw, makeMetric(rng), ctx);
    }
    cy += 20;
    [makeTriplet(rng), "INPUT VERIFIED / OUTPUT OK", `BADGE ${code(rng, "LLL-00-LLLL")}`].forEach((line) => {
      text(parent, line, cx, cy, 11.5, { palette });
      cy += 18;
    });
    cardFooter(parent, cx, cw, by + bh - 78, ctx);
    if (easter) text(parent, easter.note, cx + cw, by + 46, 8.5, { palette, anchor: "end", opacity: 0.6 });
  }

  // Spec sheet: full frame, reversed bar title, boxed table, glyph row (the black/lime table reference).
  function renderCardSpec(parent, ctx) {
    const { rng, palette, easter } = ctx;
    const w = rng.int(660, 720);
    const h = rng.int(400, 450);
    const x = (1080 - w) / 2;
    const y = (1080 - h) / 2 + rng.int(-10, 10);
    const pad = 56;
    const cx = x + pad;
    const cw = w - pad * 2;
    let cy = y + pad;

    roughRect(parent, x, y, w, h, ctx, { width: 1.2, opacity: 0.95 });

    const rolledBar = rng.chance(0.45)
      ? `${rng.pick(cjkTitles)}${rng.pick(cjkTitles)}`
      : makeBarTitle(rng);
    titleBar(parent, ctx.heroTitle?.value || rolledBar, cx, cy, cw, ctx, { height: 22, size: 11.5 });
    cy += 40;

    const subIsCjk = rng.chance(0.6);
    const rolledSub = subIsCjk ? rng.pick(cjkTitles) : (easter ? easter.status : makeStatus(rng));
    text(parent, rolledSub, cx, cy, subIsCjk ? 17 : 11.5, { palette, weight: 600 });
    cy += 26;

    drawTable(parent, cx, cy, cw, 5, ctx, { rowH: 17 });
    cy += 5 * 17 + 28;

    glyphRow(parent, cx, cy, cw, 34, 3, ctx, { strokeWidth: 1.3, set: ["sunburst", "crosshair", "diamond", "target", "roundel", "octagon"] });
    cardFooter(parent, cx, cw, y + h - pad - 16, ctx);
    if (easter) text(parent, easter.note, cx + cw, y + pad - 8, 8.5, { palette, anchor: "end", opacity: 0.6 });
  }

  // Signal card: brackets, paper bar over spread status, big CJK title (the COLOR BARS SET reference).
  function renderCardSignal(parent, ctx) {
    const { rng, palette, easter } = ctx;
    const bw = 714;
    const bh = rng.int(400, 440);
    const bx = (1080 - bw) / 2;
    const by = (1080 - bh) / 2 + rng.int(-8, 8);
    cornerBrackets(parent, bx, by, bw, bh, rng.int(28, 38), ctx, { width: 1.5 });

    const cx = bx + 62;
    const cw = bw - 124;
    let cy = by + 62;

    cardHeader(parent, cx, cw, cy, ctx);
    cy += 26;
    const rolledBar = makeBarTitle(rng);
    titleBar(parent, rolledBar, cx, cy, cw, ctx, { height: 20, size: 10.5 });
    cy += 32;
    justified(parent, easter ? easter.status : makeStatus(rng), cx, cy + 4, 11, cw, { palette, opacity: 0.95 });
    cy += 16;

    const rolled = rng.chance(0.6) ? { value: rng.pick(cjkTitles), font: "cjk" } : makeTitle(rng);
    const title = ctx.heroTitle || rolled;
    const font = fontFor(title.value, title.font);
    const titleSize = Math.min(96, (cw * 0.94) / (title.value.length * font.w));
    cy += Math.max(52, titleSize);
    text(parent, title.value, cx, cy, Math.max(52, titleSize), { palette, font: title.font, weight: 750, maxWidth: cw * 0.96, minSize: 38 });
    cy += 26;

    text(parent, makeDataLine(rng), cx, cy, 11.5, { palette });
    cy += 19;
    text(parent, makeDataLine(rng), cx, cy, 11.5, { palette });
    cardFooter(parent, cx, cw, by + bh - 76, ctx);
    if (easter) text(parent, easter.note, cx + cw, by + 48, 8.5, { palette, anchor: "end", opacity: 0.6 });
  }

  // QR pass card (the charcoal reference).
  function renderCardQr(parent, ctx) {
    const { rng, palette, easter } = ctx;
    const bw = 714;
    const bh = rng.int(360, 400);
    const bx = (1080 - bw) / 2;
    const by = (1080 - bh) / 2 + rng.int(-10, 10);
    cornerBrackets(parent, bx, by, bw, bh, rng.int(28, 38), ctx, { width: 1.5 });

    const cx = bx + 62;
    const cw = bw - 124;
    let cy = by + 66;

    cardHeader(parent, cx, cw, cy, ctx);
    cy += 22;
    dashRule(parent, cx, cy, cw, ctx, { opacity: 0.9 });
    cy += 24;
    text(parent, makeMetric(rng), cx, cy, 12, { palette });
    cy += 21;
    text(parent, makeMetric(rng), cx, cy, 12, { palette });
    cy += 22;

    const qrSize = 128;
    drawQr(parent, cx, cy, qrSize, ctx, { cells: 19 });
    const sideX = cx + qrSize + 22;
    let sideY = cy + 14;
    [ctx.heroTitle?.value || "ID", `CODE 0X${hex(rng, 4)}`, easter ? easter.status : "INPUT VERIFIED / OUTPUT OK"].forEach((line) => {
      text(parent, line, sideX, sideY, 11.5, { palette, maxWidth: cx + cw - sideX });
      sideY += 19;
    });
    if (easter) text(parent, easter.note, sideX, sideY, 9, { palette, opacity: 0.65 });
  }

  // Reversed-bar readout strip (the orange "QC READOUT" reference).
  function renderCardReadout(parent, ctx) {
    const { rng, palette, easter } = ctx;
    const bw = 714;
    const bh = rng.int(256, 292);
    const bx = (1080 - bw) / 2;
    const by = (1080 - bh) / 2;
    cornerBrackets(parent, bx, by, bw, bh, rng.int(28, 36), ctx, { width: 1.5 });

    const cx = bx + 62;
    const cw = bw - 124;
    let cy = by + 58;

    const barAccent = pickAccent(ctx); // always one draw
    const barFill = rng.chance(0.3) && palette.ink !== barAccent ? barAccent : null;
    const rolledBar = makeBarTitle(rng);
    titleBar(parent, ctx.heroTitle?.value || rolledBar, cx, cy, cw, ctx, {
      height: 22,
      size: 11.5,
      fill: barFill || (palette.id === "orange" ? palette.ink : null),
      textFill: palette.bg,
    });
    cy += 34;
    dashRule(parent, cx, cy, cw, ctx, { opacity: 0.9 });
    cy += 16;
    roughLine(parent, cx, cy, cx + cw, cy, ctx, { width: 1, opacity: 0.9 });
    cy += 24;
    text(parent, `< ${rng.int(1000, 9999)} ${rng.int(1000, 9999)} ${rng.int(10, 99)} >`, cx + cw / 2, cy, 16, { palette, anchor: "middle", letterSpacing: 2 });
    cy += 12;
    roughLine(parent, cx, cy, cx + cw, cy, ctx, { width: 1, opacity: 0.9 });
    cy += 20;
    text(parent, `CODE 0X${hex(rng, 4)}`, cx, cy, 10.5, { palette });
    cy += 24;
    text(parent, easter ? easter.status : `MOD ${code(rng, "L00")} / PORT ${rng.int(10, 99)}`, cx, cy, 11.5, { palette });
  }

  // Full-frame ruler card (the acid green reference).
  function renderCardRuler(parent, ctx) {
    const { rng, palette, easter } = ctx;
    const w = rng.int(690, 720);
    const h = rng.int(330, 350);
    const x = (1080 - w) / 2;
    const y = (1080 - h) / 2;
    const pad = 58;
    const cx = x + pad;
    const cw = w - pad * 2;
    let cy = y + pad + 8;

    roughRect(parent, x, y, w, h, ctx, { width: 1.2, opacity: 0.95 });
    cardHeader(parent, cx, cw, cy, ctx);
    cy += 34;
    drawRuler(parent, cx, cy + 12, cw, ctx, { ticks: rng.int(44, 56) });
    cy += 28;
    text(parent, `VER ${rng.int(1, 4)}.${rng.int(0, 9)}`, cx, cy, 11.5, { palette });
    cy += 19;
    text(parent, `DATA.${rng.int(100, 999)}.XML`, cx, cy, 11.5, { palette });
    cy += 30;
    dimension(parent, cx, cy, cw, easter ? easter.status : makeMetric(rng), ctx, { size: 10.5 });
    cy += 17;
    text(parent, `ID ${code(rng, "L0")}-${hex(rng, 2)}`, cx, cy, 10.5, { palette });
    cardFooter(parent, cx, cw, y + h - pad - 14, ctx);
  }

  // Minimal tag (the olive "DELTA DIVISION" reference).
  function renderCardMini(parent, ctx) {
    const { rng, palette, easter } = ctx;
    const bw = 714;
    const bh = rng.int(260, 290);
    const bx = (1080 - bw) / 2;
    const by = (1080 - bh) / 2;
    cornerBrackets(parent, bx, by, bw, bh, rng.int(28, 34), ctx, { width: 1.5 });

    const cx = bx + 62;
    const cw = bw - 124;
    let cy = by + 74;

    cardHeader(parent, cx, cw, cy, ctx);
    cy += 22;
    dashRule(parent, cx, cy, cw, ctx, { opacity: 0.9 });
    cy += 28;
    const miniPills = [makeBadge(rng), makeBadge(rng), makeBadge(rng)];
    const pillAccent = pickAccent(ctx); // always one draw
    const pillSolid = rng.chance(0.55) && palette.ink !== pillAccent;
    pillChain(parent, miniPills, cx, cy - 12, ctx, {
      size: 9.5,
      solid: pillSolid,
      accentFill: pillSolid ? pillAccent : null,
    });
    cy += 20;
    const rolledLine = makeDataLine(rng);
    text(parent, ctx.heroTitle?.value || rolledLine, cx, cy, 11.5, { palette });
    cy += 20;
    text(parent, easter ? easter.status : `STATUS > ${rng.pick(statusStates)}`, cx, cy, 11.5, { palette });
  }

  // ---- texture ---------------------------------------------------------------

  function speckleOverlay(parent, ctx) {
    const { rng, palette } = ctx;
    const group = append(parent, "g", {});
    // bg-colored specks erode the ink like a worn screen print
    for (let i = 0; i < 170; i += 1) {
      append(group, "rect", {
        x: rng.int(0, 1080),
        y: rng.int(0, 1080),
        width: round(rng.float(0.6, 2.4)),
        height: round(rng.float(0.6, 2.4)),
        fill: palette.bg,
        opacity: round(rng.float(0.55, 1)),
      });
    }
    // faint ink dust on the ground
    for (let i = 0; i < 70; i += 1) {
      append(group, "rect", {
        x: rng.int(0, 1080),
        y: rng.int(0, 1080),
        width: round(rng.float(0.5, 1.8)),
        height: round(rng.float(0.5, 1.8)),
        fill: palette.ink,
        opacity: round(rng.float(0.05, 0.16)),
      });
    }
    for (let i = 0; i < 8; i += 1) {
      const x = rng.int(0, 1040);
      const y = rng.int(0, 1040);
      roughLine(group, x, y, x + rng.int(-90, 90), y + rng.int(-90, 90), ctx, {
        width: 0.5,
        opacity: rng.float(0.02, 0.06),
      });
    }
  }

  // ---- render -----------------------------------------------------------------

  // Both always draw from the rng so switching between auto and a fixed
  // palette/mode recolors or reframes the same composition instead of re-rolling it.
  function getPalette(rng, choice, settings) {
    // Always consume exactly one draw so switching palettes only recolors the
    // same composition instead of re-rolling it — this invariant must hold for
    // every branch below, including "generate".
    const lucky = rng.pick(palettes);
    if (choice === "generate") {
      const seed = (settings && settings.seed) || "seed";
      const harmony = (settings && settings.harmony) || "auto";
      const colorCount = (settings && settings.colorCount) || 3;
      return generatePalette(seed, harmony, colorCount);
    }
    if (choice !== "auto") {
      return normalizePalette(palettes.find((palette) => palette.id === choice) || palettes[0]);
    }
    return normalizePalette(lucky);
  }

  function resolveMode(rng, choice) {
    const lucky = rng.chance(0.58) ? "board" : "card";
    return choice !== "auto" ? choice : lucky;
  }

  function collectSettings() {
    return {
      seed: seedInput.value.trim(),
      mode: modeSelect.value,
      palette: paletteSelect.value,
      // Optional-chained so this stays safe until the UI controls are added.
      harmony: document.getElementById("harmonySelect")?.value || "auto",
      colorCount: Number(document.getElementById("colorCountInput")?.value) || 3,
      density: Number(densityInput.value),
      drift: Number(jitterInput.value),
      wear: Number(wearInput.value),
      bite: Number(biteInput.value),
      blur: Number(blurInput.value),
      texture: textureInput.checked,
      hero: heroInput.value.trim(),
      tokens: tokenInputs.map((el) => el.value.trim()),
      pngSize: Number(sizeSelect.value),
    };
  }

  // Renders one graphic into any target svg — the main stage or a library thumbnail.
  function renderGraphic(targetSvg, settings) {
    const seed = settings.seed || "seed";
    const rng = new Rng(seed);
    const palette = getPalette(rng, settings.palette, settings);
    const mode = resolveMode(rng, settings.mode);
    const density = settings.density;
    const jitter = settings.drift;
    const texture = settings.texture;
    const wear = settings.wear;
    const bite = settings.bite;
    const blur = settings.blur ?? 0;
    const easter = getEasterEgg(seed);
    const build = `${rng.int(1, 999)}`.padStart(3, "0");
    const id = `${hashString(seed).toString(16).slice(0, 4).toUpperCase()}`;

    const hero = (settings.hero || "").toUpperCase();
    customTokens = settings.tokens.map((t) => t.trim().toUpperCase()).filter(Boolean);
    tokenRng = new Rng(`${seed}::tokens`);
    const heroTitle = hero ? { value: hero, font: guessFont(hero) } : easter?.title || null;

    targetSvg.replaceChildren();
    targetSvg.setAttribute("xmlns", NS);
    targetSvg.setAttribute("width", "1080");
    targetSvg.setAttribute("height", "1080");

    const ctx = { rng, palette, mode, density, jitter, texture, easter, heroTitle };

    const useGrain = texture;
    const useWear = wear > 0;
    const useBite = bite > 0;
    const useBlur = blur > 0;
    const filterId = `inkGrain-${hashString(seed).toString(16)}`;
    if (useGrain || useWear || useBite || useBlur) {
      const defs = append(targetSvg, "defs", {});
      const filter = append(defs, "filter", { id: filterId, x: "-3%", y: "-3%", width: "106%", height: "106%" });
      // filter seeds derive from the seed string, NOT the main rng stream, so
      // texture/wear controls are pure post-processing and never re-roll the art
      let last = "SourceGraphic";
      if (useGrain) {
        append(filter, "feTurbulence", {
          type: "fractalNoise",
          baseFrequency: "0.03 0.038",
          numOctaves: 2,
          seed: (hashString(`${seed}::warp`) % 9998) + 1,
          result: "warp",
        });
        append(filter, "feDisplacementMap", {
          in: last,
          in2: "warp",
          scale: round(0.35 + jitter * 0.22),
          xChannelSelector: "R",
          yChannelSelector: "G",
          result: "warped",
        });
        last = "warped";
      }
      if (useBite) {
        const s = bite / 10;
        // 1. micro-displacement: fine turbulence bends anchor points along strokes
        append(filter, "feTurbulence", {
          type: "fractalNoise",
          baseFrequency: "0.09 0.11",
          numOctaves: 2,
          seed: (hashString(`${seed}::bite`) % 9998) + 1,
          result: "biteWarp",
        });
        append(filter, "feDisplacementMap", {
          in: last,
          in2: "biteWarp",
          scale: round((0.2 + 0.7 * s) * 100) / 100,
          xChannelSelector: "R",
          yChannelSelector: "G",
          result: "bent",
        });
        // 2. optional bleed: this used to be forced by Ink bite. Keep it
        //    separate so structural bite can stay crisp by default.
        let biteInputName = "bent";
        if (useBlur) {
          append(filter, "feGaussianBlur", { in: "bent", stdDeviation: blurDeviation(blur), result: "bled" });
          biteInputName = "bled";
        }
        // 3. edge bite: alpha curve preserves geometry while chewing
        //    antialiased edges.
        const transfer = append(filter, "feComponentTransfer", { in: biteInputName, result: "bitten" });
        append(transfer, "feFuncA", {
          type: "gamma",
          exponent: round((1 + 2.4 * s) * 100) / 100,
          amplitude: round((1 + 1.1 * s) * 100) / 100,
          offset: 0,
        });
        // 4. plate pitting: mid-frequency alpha erosion breaks thin segments organically
        const pk = round(1.15 * s * 100) / 100;
        append(filter, "feTurbulence", {
          type: "fractalNoise",
          baseFrequency: "0.2 0.24",
          numOctaves: 2,
          seed: (hashString(`${seed}::pit`) % 9998) + 1,
          result: "pitNoise",
        });
        append(filter, "feColorMatrix", {
          in: "pitNoise",
          type: "matrix",
          values: `0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  ${pk} 0 0 0 ${round((1 - pk) * 100) / 100}`,
          result: "pitMask",
        });
        append(filter, "feComposite", { in: "bitten", in2: "pitMask", operator: "in", result: "pitted" });
        last = "pitted";
      }
      if (useBlur && !useBite) {
        append(filter, "feGaussianBlur", { in: last, stdDeviation: blurDeviation(blur), result: "softened" });
        last = "softened";
      }
      if (useWear) {
        // uneven ink pull: soft horizontal-leaning blotches thin the print alpha
        const k = round((wear / 10) * 1.5 * 100) / 100;
        append(filter, "feTurbulence", {
          type: "fractalNoise",
          baseFrequency: "0.0035 0.009",
          numOctaves: 3,
          seed: (hashString(`${seed}::wear`) % 9998) + 1,
          result: "wearNoise",
        });
        append(filter, "feColorMatrix", {
          in: "wearNoise",
          type: "matrix",
          values: `0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  ${k} 0 0 0 ${round((1 - k) * 100) / 100}`,
          result: "wearMask",
        });
        append(filter, "feComposite", { in: last, in2: "wearMask", operator: "in" });
      }
    }

    append(targetSvg, "rect", { width: 1080, height: 1080, fill: palette.bg });
    const art = append(targetSvg, "g", useGrain || useWear || useBite ? { filter: `url(#${filterId})` } : {});

    if (mode === "board") renderBoard(art, ctx);
    else renderCard(art, ctx);
    if (texture) speckleOverlay(art, ctx);

    return { seed, mode, palette, id, build, easter };
  }

  function queuePreviewDraw() {
    if (!previewCanvas || !previewFrame) return;
    cancelAnimationFrame(previewFrameId);
    previewFrameId = requestAnimationFrame(drawPreviewCanvas);
  }

  function drawPreviewCanvas() {
    const rect = previewFrame.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const drawId = ++previewDrawId;
    const scale = Math.min(3, Math.max(2, Math.ceil((window.devicePixelRatio || 1) * 1.5)));
    const pixelWidth = Math.max(1, Math.round(rect.width * scale));
    const pixelHeight = Math.max(1, Math.round(rect.height * scale));
    const svgText = serializeSvg(pixelWidth, pixelHeight);
    const blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(url);
      if (drawId !== previewDrawId) return;

      if (previewCanvas.width !== pixelWidth) previewCanvas.width = pixelWidth;
      if (previewCanvas.height !== pixelHeight) previewCanvas.height = pixelHeight;

      const context = previewCanvas.getContext("2d");
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, pixelWidth, pixelHeight);
      context.drawImage(image, 0, 0, pixelWidth, pixelHeight);
    };

    image.onerror = () => {
      URL.revokeObjectURL(url);
    };

    image.src = url;
  }

  function renderPaletteStrip(palette) {
    if (!paletteStrip) return;
    paletteStrip.replaceChildren();
    const nameEl = document.createElement("div");
    nameEl.className = "palette-name";
    nameEl.textContent = palette.name || palette.id || "palette";
    paletteStrip.appendChild(nameEl);

    const row = document.createElement("div");
    row.className = "swatch-row";
    const seen = new Set();
    const entries = [];
    const add = (label, hex) => {
      if (!hex || seen.has(hex)) return;
      seen.add(hex);
      entries.push([label, hex]);
    };
    add("bg", palette.bg);
    add("ink", palette.ink);
    (palette.accents || []).forEach((hex, i) => add("a" + (i + 1), hex));
    add("punch", palette.punch);
    entries.forEach(([label, hex]) => {
      const s = document.createElement("div");
      s.className = "swatch";
      const chip = document.createElement("i");
      chip.style.background = hex;
      const code = document.createElement("code");
      code.textContent = hex;
      s.title = label + " " + hex;
      s.appendChild(chip);
      s.appendChild(code);
      row.appendChild(s);
    });
    paletteStrip.appendChild(row);
  }

  function render() {
    if (!seedInput.value.trim()) seedInput.value = randomSeed();
    const settings = collectSettings();
    const meta = renderGraphic(svg, settings);
    currentMeta = meta;

    readoutMode.textContent = meta.mode.toUpperCase();
    readoutId.textContent = meta.id;
    statusStrip.textContent = `${meta.palette.name.toUpperCase()} // ${meta.mode.toUpperCase()} // ${meta.easter?.status || "INPUT VERIFIED / OUTPUT OK"}`;
    buildPill.textContent = `BUILD ${meta.build}`;
    const params = new URLSearchParams();
    params.set("s", meta.seed);
    if (settings.hero) params.set("h", settings.hero);
    settings.tokens.forEach((token, i) => {
      if (token) params.set(`t${i + 1}`, token);
    });
    history.replaceState(null, "", `#${params.toString()}`);
    renderPaletteStrip(meta.palette);
    queuePreviewDraw();
  }

  // ---- export -------------------------------------------------------------------

  function serializeSvg(width = 1080, height = 1080) {
    const clone = svg.cloneNode(true);
    clone.setAttribute("xmlns", NS);
    clone.setAttribute("width", String(width));
    clone.setAttribute("height", String(height));
    clone.removeAttribute("class");
    clone.removeAttribute("aria-hidden");
    clone.setAttribute("role", "img");
    clone.setAttribute("aria-label", "Generated micrographic");
    return `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(clone)}`;
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 300);
  }

  function exportSvg() {
    const filename = `${slug(currentMeta?.seed || "micrographic")}.svg`;
    if (invoke) {
      invoke("export_text_file", { filename, contents: serializeSvg() })
        .then((path) => toast(`Saved ${shortPath(path)}`))
        .catch((err) => toast(`Export failed: ${err}`));
      return;
    }
    const blob = new Blob([serializeSvg()], { type: "image/svg+xml;charset=utf-8" });
    downloadBlob(blob, filename);
  }

  function exportPng() {
    const size = Number(sizeSelect.value);
    const filename = `${slug(currentMeta?.seed || "micrographic")}-${size}.png`;
    const svgText = serializeSvg(size, size);
    const blob = new Blob([svgText], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext("2d");
      context.fillStyle = currentMeta?.palette.bg || "#efece3";
      context.fillRect(0, 0, size, size);
      context.drawImage(image, 0, 0, size, size);
      canvas.toBlob((pngBlob) => {
        URL.revokeObjectURL(url);
        if (!pngBlob) return;
        if (invoke) {
          const reader = new FileReader();
          reader.onload = () => {
            const base64Data = String(reader.result).split(",")[1] || "";
            invoke("export_binary_file", { filename, base64Data })
              .then((path) => toast(`Saved ${shortPath(path)}`))
              .catch((err) => toast(`Export failed: ${err}`));
          };
          reader.readAsDataURL(pngBlob);
        } else {
          downloadBlob(pngBlob, filename);
        }
      }, "image/png");
    };
    image.onerror = () => URL.revokeObjectURL(url);
    image.src = url;
  }

  // ---- design library (Tauri only) ---------------------------------------------

  const invoke = window.__TAURI__?.core?.invoke || null;
  const designNameInput = document.getElementById("designNameInput");
  const saveDesignButton = document.getElementById("saveDesignButton");
  const copyYamlButton = document.getElementById("copyYamlButton");
  const importYamlButton = document.getElementById("importYamlButton");
  const libraryButton = document.getElementById("libraryButton");
  const libraryDrawer = document.getElementById("libraryDrawer");
  const libraryGrid = document.getElementById("libraryGrid");
  const libraryFolder = document.getElementById("libraryFolder");
  const libraryClose = document.getElementById("libraryClose");
  const revealFolderButton = document.getElementById("revealFolderButton");
  const importModal = document.getElementById("importModal");
  const importText = document.getElementById("importText");
  const importSubmit = document.getElementById("importSubmit");
  const importCancel = document.getElementById("importCancel");
  const toastEl = document.getElementById("toast");

  let toastTimer = null;
  let libraryFolderPath = "";

  function toast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
  }

  function shortPath(path) {
    const parts = String(path).split("/");
    return parts.slice(-3).join("/");
  }

  function buildArtifact() {
    const settings = collectSettings();
    return {
      title: designNameInput.value.trim() || settings.seed || "untitled",
      schema_version: 1,
      source_app: "Micrographic",
      created_at: new Date().toISOString(),
      generator: {
        seed: settings.seed,
        mode: settings.mode,
        palette: settings.palette,
        density: settings.density,
        drift: settings.drift,
        wear: settings.wear,
        bite: settings.bite,
        blur: settings.blur,
        texture: settings.texture,
      },
      text: {
        hero: settings.hero,
        token1: settings.tokens[0] || "",
        token2: settings.tokens[1] || "",
        token3: settings.tokens[2] || "",
      },
      png_size: settings.pngSize,
    };
  }

  function restoreArtifact(design) {
    seedInput.value = design.generator.seed;
    modeSelect.value = design.generator.mode;
    paletteSelect.value = design.generator.palette;
    densityInput.value = design.generator.density;
    jitterInput.value = design.generator.drift;
    wearInput.value = design.generator.wear;
    biteInput.value = design.generator.bite;
    blurInput.value = design.generator.blur ?? 0;
    textureInput.checked = design.generator.texture;
    heroInput.value = design.text.hero;
    tokenInputs[0].value = design.text.token1;
    tokenInputs[1].value = design.text.token2;
    tokenInputs[2].value = design.text.token3;
    sizeSelect.value = String(design.png_size);
    designNameInput.value = design.title;
    render();
  }

  function copyToClipboard(text) {
    if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
    return Promise.resolve();
  }

  function artifactSettings(design) {
    return {
      seed: design.generator.seed,
      mode: design.generator.mode,
      palette: design.generator.palette,
      density: design.generator.density,
      drift: design.generator.drift,
      wear: 0,
      bite: 0,
      blur: 0,
      texture: false,
      hero: design.text.hero,
      tokens: [design.text.token1, design.text.token2, design.text.token3],
      pngSize: design.png_size,
    };
  }

  function renderLibrary(scan) {
    libraryFolderPath = scan.folder;
    libraryFolder.textContent = shortPath(scan.folder) + (scan.skipped ? ` // ${scan.skipped} skipped` : "");
    libraryGrid.replaceChildren();
    if (!scan.items.length) {
      const empty = document.createElement("p");
      empty.className = "library-empty";
      empty.textContent = "No saved designs yet. Dial something in and hit Save.";
      libraryGrid.appendChild(empty);
      return;
    }
    scan.items.forEach((item) => {
      const card = document.createElement("div");
      card.className = "library-card";

      const thumb = document.createElementNS(NS, "svg");
      thumb.setAttribute("viewBox", "0 0 1080 1080");
      thumb.classList.add("library-thumb");
      // thumbnails render clean (no grain/wear/bite/blur) for speed and crispness
      renderGraphic(thumb, artifactSettings(item.design));
      card.appendChild(thumb);

      const title = document.createElement("strong");
      title.textContent = item.design.title;
      card.appendChild(title);

      const meta = document.createElement("span");
      meta.textContent = `${item.design.generator.seed} // ${item.design.generator.palette} // ${item.design.generator.mode}`;
      card.appendChild(meta);

      const actions = document.createElement("div");
      actions.className = "library-card-actions";
      [
        ["Load", () => { restoreArtifact(item.design); closeLibrary(); toast(`Loaded "${item.design.title}"`); }],
        ["Reveal", () => invoke("reveal_in_finder", { path: item.path })],
        ["Trash", () => {
          invoke("delete_design", { path: item.path })
            .then(() => { toast(`Moved "${item.design.title}" to Trash`); openLibrary(); })
            .catch((err) => toast(`Delete failed: ${err}`));
        }],
      ].forEach(([label, handler]) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = label;
        button.addEventListener("click", handler);
        actions.appendChild(button);
      });
      card.appendChild(actions);
      libraryGrid.appendChild(card);
    });
  }

  function openLibrary() {
    invoke("scan_library")
      .then((scan) => {
        renderLibrary(scan);
        libraryDrawer.hidden = false;
      })
      .catch((err) => toast(`Library scan failed: ${err}`));
  }

  function closeLibrary() {
    libraryDrawer.hidden = true;
  }

  function bindLibrary() {
    if (!invoke) return; // browser mode: section stays hidden
    document.body.classList.add("tauri");
    document.getElementById("libraryBlock").hidden = false;

    saveDesignButton.addEventListener("click", () => {
      invoke("save_design", { design: buildArtifact() })
        .then((path) => toast(`Saved ${shortPath(path)}`))
        .catch((err) => toast(`Save failed: ${err}`));
    });

    copyYamlButton.addEventListener("click", () => {
      invoke("design_to_yaml", { design: buildArtifact() })
        .then((yaml) => copyToClipboard(yaml))
        .then(() => toast("Design YAML copied"))
        .catch((err) => toast(`Copy failed: ${err}`));
    });

    importYamlButton.addEventListener("click", () => {
      importText.value = "";
      importModal.hidden = false;
      importText.focus();
    });

    importSubmit.addEventListener("click", () => {
      invoke("parse_design_yaml", { text: importText.value })
        .then((design) => {
          importModal.hidden = true;
          restoreArtifact(design);
          toast(`Imported "${design.title}"`);
        })
        .catch((err) => toast(String(err)));
    });

    importCancel.addEventListener("click", () => {
      importModal.hidden = true;
    });

    libraryButton.addEventListener("click", openLibrary);
    libraryClose.addEventListener("click", closeLibrary);
    revealFolderButton.addEventListener("click", () => {
      if (libraryFolderPath) invoke("reveal_in_finder", { path: libraryFolderPath });
    });
  }

  // ---- wiring -----------------------------------------------------------------

  function lucky() {
    seedInput.value = randomSeed();
    render();
  }

  function bind() {
    luckyButton.addEventListener("click", lucky);
    [seedInput, modeSelect, paletteSelect, harmonySelect, colorCountInput, densityInput, jitterInput, wearInput, biteInput, blurInput, textureInput, heroInput, ...tokenInputs].forEach((control) => {
      control.addEventListener("input", render);
      control.addEventListener("change", render);
    });
    exportSvgButton.addEventListener("click", exportSvg);
    exportPngButton.addEventListener("click", exportPng);
    document.addEventListener("keydown", (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement) return;
      if (event.key === "l" || event.key === "L" || event.key === " ") {
        event.preventDefault();
        lucky();
      }
    });
    window.addEventListener("hashchange", () => {
      if (applyHashParams()) render();
    });
    window.addEventListener("resize", queuePreviewDraw);
  }

  function readHashParams() {
    const params = new URLSearchParams(location.hash.replace(/^#/, ""));
    return {
      seed: params.get("s") || "",
      hero: params.get("h") || "",
      tokens: [params.get("t1") || "", params.get("t2") || "", params.get("t3") || ""],
    };
  }

  // Returns true when the hash carried state that differs from the inputs.
  function applyHashParams() {
    const { seed, hero, tokens } = readHashParams();
    if (!seed) return false;
    const changed =
      seed !== seedInput.value ||
      hero !== heroInput.value ||
      tokens.some((token, i) => token !== tokenInputs[i].value);
    if (!changed) return false;
    seedInput.value = seed;
    heroInput.value = hero;
    tokenInputs.forEach((el, i) => {
      el.value = tokens[i];
    });
    return true;
  }

  bind();
  bindLibrary();
  if (!applyHashParams()) seedInput.value = randomSeed();
  render();
})();
