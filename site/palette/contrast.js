/*
 * contrast.js — dependency-free WCAG 2.x contrast engine.
 * Exposes window.Contrast. No modules, no imports, no network.
 *
 * Port of the math used by jxnblk/colorable (via harthur/color), reimplemented
 * from first principles per extracted/colorable-algorithm.md.
 */
(function (global) {
  "use strict";

  // WCAG minimum contrast ratios (verbatim from colorable index.js).
  var MINIMUMS = {
    aa: 4.5, // normal text
    aaLarge: 3, // large text (>=18pt or 14pt bold)
    aaa: 7, // normal text
    aaaLarge: 4.5 // large text
  };

  function clamp(n, min, max) {
    return Math.min(max, Math.max(min, n));
  }

  // Accepts "#rgb", "#rrggbb", "rgb", "rrggbb" (case-insensitive).
  // Returns a normalized "#rrggbb" string, or null when invalid.
  function normalizeHex(input) {
    if (typeof input !== "string") return null;
    var hex = input.trim().replace(/^#/, "").toLowerCase();
    if (/^[0-9a-f]{3}$/.test(hex)) {
      hex = hex[0] + hex[0] + hex[1] + hex[1] + hex[2] + hex[2];
    }
    if (/^[0-9a-f]{6}$/.test(hex)) return "#" + hex;
    return null;
  }

  function isValidHex(input) {
    return normalizeHex(input) !== null;
  }

  // "#rrggbb" -> { r, g, b } in 0..255. Returns null when invalid.
  function hexToRgb(input) {
    var hex = normalizeHex(input);
    if (!hex) return null;
    return {
      r: parseInt(hex.slice(1, 3), 16),
      g: parseInt(hex.slice(3, 5), 16),
      b: parseInt(hex.slice(5, 7), 16)
    };
  }

  function channelHex(n) {
    var v = clamp(Math.round(n), 0, 255).toString(16);
    return v.length === 1 ? "0" + v : v;
  }

  // { r, g, b } -> "#rrggbb".
  function rgbToHex(rgb) {
    return "#" + channelHex(rgb.r) + channelHex(rgb.g) + channelHex(rgb.b);
  }

  // { r, g, b } (0..255) -> { h: 0..360, s: 0..100, l: 0..100 }.
  function rgbToHsl(rgb) {
    var r = rgb.r / 255;
    var g = rgb.g / 255;
    var b = rgb.b / 255;
    var max = Math.max(r, g, b);
    var min = Math.min(r, g, b);
    var l = (max + min) / 2;
    var h = 0;
    var s = 0;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) {
        h = (g - b) / d + (g < b ? 6 : 0);
      } else if (max === g) {
        h = (b - r) / d + 2;
      } else {
        h = (r - g) / d + 4;
      }
      h /= 6;
    }
    return {
      h: Math.round(h * 360),
      s: Math.round(s * 100),
      l: Math.round(l * 100)
    };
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
    var h = ((((hsl.h % 360) + 360) % 360) / 360);
    var s = clamp(hsl.s, 0, 100) / 100;
    var l = clamp(hsl.l, 0, 100) / 100;
    var r;
    var g;
    var b;
    if (s === 0) {
      r = g = b = l; // achromatic
    } else {
      var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      var p = 2 * l - q;
      r = hueToRgb(p, q, h + 1 / 3);
      g = hueToRgb(p, q, h);
      b = hueToRgb(p, q, h - 1 / 3);
    }
    return {
      r: Math.round(r * 255),
      g: Math.round(g * 255),
      b: Math.round(b * 255)
    };
  }

  // sRGB gamma expansion for a single 0..255 channel (WCAG 2.x).
  function linearize(channel) {
    var s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  }

  // WCAG relative luminance for an { r, g, b } color, range 0..1.
  function relativeLuminance(rgb) {
    return (
      0.2126 * linearize(rgb.r) +
      0.7152 * linearize(rgb.g) +
      0.0722 * linearize(rgb.b)
    );
  }

  // Full-precision contrast ratio between two hex colors (range 1..21).
  // Returns NaN when either input is not a valid hex color.
  function contrastRatio(hexA, hexB) {
    var a = hexToRgb(hexA);
    var b = hexToRgb(hexB);
    if (!a || !b) return NaN;
    var la = relativeLuminance(a);
    var lb = relativeLuminance(b);
    var lighter = Math.max(la, lb);
    var darker = Math.min(la, lb);
    return (lighter + 0.05) / (darker + 0.05);
  }

  // ratio -> { aa, aaLarge, aaa, aaaLarge } booleans (>= thresholds).
  function scoreAccessibility(ratio) {
    return {
      aa: ratio >= MINIMUMS.aa,
      aaLarge: ratio >= MINIMUMS.aaLarge,
      aaa: ratio >= MINIMUMS.aaa,
      aaaLarge: ratio >= MINIMUMS.aaaLarge
    };
  }

  // 2-decimal display string (full precision is preserved by contrastRatio).
  function formatRatio(ratio) {
    if (typeof ratio !== "number" || !isFinite(ratio)) return "—";
    return ratio.toFixed(2);
  }

  // Coarse conformance tier for a ratio, used for matrix/legend tinting.
  function tier(ratio) {
    if (ratio >= MINIMUMS.aaa) return "aaa"; // >= 7
    if (ratio >= MINIMUMS.aa) return "aa"; // >= 4.5
    if (ratio >= MINIMUMS.aaLarge) return "large"; // >= 3
    return "fail";
  }

  // Load-time self-check against the reference vectors in the algorithm doc.
  function selfCheck() {
    var vectors = [
      { fg: "#000000", bg: "#ffffff", expect: 21.0 },
      { fg: "#ffffff", bg: "#ffffff", expect: 1.0 },
      { fg: "#767676", bg: "#ffffff", expect: 4.54 }
    ];
    var passed = 0;
    for (var i = 0; i < vectors.length; i++) {
      var v = vectors[i];
      var got = Number(contrastRatio(v.fg, v.bg).toFixed(2));
      var ok = got === v.expect;
      if (ok) {
        passed += 1;
      }
      console.assert(
        ok,
        "[Contrast] self-check FAILED: " +
          v.fg +
          " on " +
          v.bg +
          " expected " +
          v.expect.toFixed(2) +
          " got " +
          got.toFixed(2)
      );
    }
    var summary = passed === vectors.length ? "PASS" : "FAIL";
    console.log(
      "[Contrast] self-check " +
        summary +
        " — " +
        passed +
        "/" +
        vectors.length +
        " reference vectors"
    );
    return passed === vectors.length;
  }

  var Contrast = {
    MINIMUMS: MINIMUMS,
    normalizeHex: normalizeHex,
    isValidHex: isValidHex,
    hexToRgb: hexToRgb,
    rgbToHex: rgbToHex,
    rgbToHsl: rgbToHsl,
    hslToRgb: hslToRgb,
    relativeLuminance: relativeLuminance,
    contrastRatio: contrastRatio,
    scoreAccessibility: scoreAccessibility,
    formatRatio: formatRatio,
    tier: tier,
    selfCheck: selfCheck
  };

  global.Contrast = Contrast;

  // Run the self-check immediately on load.
  selfCheck();
})(typeof window !== "undefined" ? window : this);
