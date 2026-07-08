/*
 * colorable.js — multi-color UI palette picker.
 *
 * Random ports the colorable.jxnblk.com rule family (jxnblk/colorable-app +
 * jxnblk/hello-color, both MIT):
 *   base  = chroma.random()                  -> uniform random hex
 *   hello = hello(base) with defaults        -> { color, scale, hues }
 * hello-color starts from the RGB negation of base and pushes it toward
 * black/white in Lab space (chroma darken/brighten = ±18 L* per unit) in
 * 1/16 multiplier steps until contrast(base, color) > 3; if it pins at an
 * extreme it restarts in the opposite direction (multiplier -18/16).
 *
 * Random yields just the classic pair [base, color], like the reference.
 * "+ Add color" grows the palette from that pair along hello's own ladder:
 * the 3 rotated hues, then 2 interior steps of the 8-step base→color scale,
 * then hello-text chained off the newest color.
 *
 * Every ordered fg/bg pairing above the chosen WCAG level is rendered as a
 * pickable tile; selecting one previews mock UI controls and copies CSS.
 *
 * WCAG math comes from ../palette/contrast.js (window.Contrast).
 */
(function () {
  "use strict";

  var C = window.Contrast;

  var $ = function (id) {
    return document.getElementById(id);
  };

  // --- float-precision HSL (h 0..360, s/l 0..1, chroma-js domains) ---------

  // Contrast.rgbToHsl rounds to integer percent; hue rotation keeps floats.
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
      h *= 60;
    }
    return [h, s, l];
  }

  function hslToHex(hsl) {
    // Contrast.hslToRgb takes s/l in 0..100 and does not round its inputs.
    return C.rgbToHex(
      C.hslToRgb({ h: hsl[0], s: hsl[1] * 100, l: hsl[2] * 100 })
    );
  }

  // --- Lab (D65) for chroma-style darken/brighten --------------------------

  var LAB_K = 18; // chroma-js: one darken/brighten unit = 18 L*
  var LAB_T0 = Math.pow(6 / 29, 3);
  var LAB_T1 = 3 * Math.pow(6 / 29, 2);
  var WHITE = { x: 0.95047, y: 1, z: 1.08883 };

  function srgbLinear(channel) {
    var s = channel / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  }

  function labF(t) {
    return t > LAB_T0 ? Math.cbrt(t) : t / LAB_T1 + 4 / 29;
  }

  function rgbToLab(rgb) {
    var r = srgbLinear(rgb.r);
    var g = srgbLinear(rgb.g);
    var b = srgbLinear(rgb.b);
    var fx = labF((0.4124564 * r + 0.3575761 * g + 0.1804375 * b) / WHITE.x);
    var fy = labF((0.2126729 * r + 0.7151522 * g + 0.072175 * b) / WHITE.y);
    var fz = labF((0.0193339 * r + 0.119192 * g + 0.9503041 * b) / WHITE.z);
    return { l: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
  }

  function labToRgb(lab) {
    var fy = (lab.l + 16) / 116;
    var fx = fy + lab.a / 500;
    var fz = fy - lab.b / 200;
    var fInv = function (t) {
      return t > 6 / 29 ? t * t * t : LAB_T1 * (t - 4 / 29);
    };
    var x = WHITE.x * fInv(fx);
    var y = WHITE.y * fInv(fy);
    var z = WHITE.z * fInv(fz);
    var channel = function (c) {
      c = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
      return Math.min(255, Math.max(0, Math.round(c * 255)));
    };
    return {
      r: channel(3.2404542 * x - 1.5371385 * y - 0.4985314 * z),
      g: channel(-0.969266 * x + 1.8760108 * y + 0.041556 * z),
      b: channel(0.0556434 * x - 0.2040259 * y + 1.0572252 * z)
    };
  }

  // chroma-style .brighten(amount); negative amount darkens.
  function brighten(hex, amount) {
    var lab = rgbToLab(C.hexToRgb(hex));
    lab.l += LAB_K * amount;
    return C.rgbToHex(labToRgb(lab));
  }

  // --- hello-color port (defaults: saturation=0, lightness=1/16, contrast=3)

  function negate(hex) {
    var rgb = C.hexToRgb(hex);
    return C.rgbToHex({ r: 255 - rgb.r, g: 255 - rgb.g, b: 255 - rgb.b });
  }

  function helloText(baseHex) {
    var LIGHTNESS = 1 / 16;
    var TARGET = 3;
    var neg = negate(baseHex);
    var negIsDark =
      C.contrastRatio(neg, "#000000") < C.contrastRatio(neg, "#ffffff");

    var candidate = function (multiplier) {
      if (multiplier === 1) return neg;
      var amount = multiplier * LIGHTNESS;
      // hello-color: brighten a dark negation, darken a light one.
      return brighten(neg, negIsDark ? amount : -amount);
    };

    var multiplier = 17 / 16;
    var color = candidate(multiplier);
    // Worst case needs ~1400 steps (each step moves ~1.1 L*, possibly across
    // the whole L* range twice after a pinned restart) — 4096 is ample.
    for (var i = 0; i < 4096; i++) {
      if (C.contrastRatio(baseHex, color) > TARGET) return color;
      var hsl = rgbToHsl(C.hexToRgb(color));
      var s = hsl[1];
      var l = hsl[2];
      if ((s === 0 || s === 1) && (l === 0 || l === 1)) {
        // Pinned at black/white without reaching the target: reverse
        // direction, exactly like hello-color's -18/16 restart.
        multiplier = -18 / 16;
      } else {
        multiplier += (multiplier < 0 ? -1 : 1) / 16;
      }
      color = candidate(multiplier);
    }
    // Unreachable in practice (black or white always exceeds 3:1 against any
    // color), kept as a loud fallback per "errors should never pass silently".
    console.warn("[Colorable] helloText did not converge for " + baseHex);
    return C.contrastRatio(baseHex, "#ffffff") >=
      C.contrastRatio(baseHex, "#000000")
      ? "#ffffff"
      : "#000000";
  }

  // hello-color getHues: rotate base hue by 360/(count+1) increments.
  function helloHues(baseHex, count) {
    var hsl = rgbToHsl(C.hexToRgb(baseHex));
    var hues = [];
    for (var i = 0; i < count; i++) {
      var deg = (360 / (count + 1)) * (i + 1);
      hues.push(hslToHex([(hsl[0] + deg) % 360, hsl[1], hsl[2]]));
    }
    return hues;
  }

  // hello-color scale: chroma.scale([base, color]).colors(n) = RGB lerp.
  function helloScale(aHex, bHex, n) {
    var a = C.hexToRgb(aHex);
    var b = C.hexToRgb(bHex);
    var out = [];
    for (var i = 0; i < n; i++) {
      var t = n === 1 ? 0 : i / (n - 1);
      out.push(
        C.rgbToHex({
          r: Math.round(a.r + (b.r - a.r) * t),
          g: Math.round(a.g + (b.g - a.g) * t),
          b: Math.round(a.b + (b.b - a.b) * t)
        })
      );
    }
    return out;
  }

  // chroma.random(): uniform over all 24-bit colors.
  function randomHex() {
    var n = Math.floor(Math.random() * 0x1000000);
    return "#" + ("00000" + n.toString(16)).slice(-6);
  }

  // Next color for "+ Add color": walk hello's ladder derived from the
  // palette's base pair (colors[0] and colors[1]), skipping colors already
  // present — 3 rotated hues, then the 2 interior base→text scale steps,
  // then hello-text chained off the newest color.
  function nextColor() {
    var base = state.colors[0];
    var text = state.colors[1] || helloText(base);
    var scale = helloScale(base, text, 8);
    var ladder = helloHues(base, 3).concat([scale[2], scale[5]]);
    for (var i = 0; i < ladder.length; i++) {
      var hex = C.normalizeHex(ladder[i]);
      if (hex && state.colors.indexOf(hex) < 0) return hex;
    }
    // Ladder exhausted: chain a fresh hello family off the newest color.
    var derived = helloText(state.colors[state.colors.length - 1]);
    if (state.colors.indexOf(derived) < 0) return derived;
    for (var j = 0; j < 64; j++) {
      var random = randomHex();
      if (state.colors.indexOf(random) < 0) return random;
    }
    return null;
  }

  // --- state + URL ----------------------------------------------------------

  var state = {
    // Reference defaults: base hsl(158,1,.5) with text hsl(200,1,.2).
    colors: [hslToHex([158, 1, 0.5]), hslToHex([200, 1, 0.2])],
    threshold: 3,
    selected: null // { fg, bg } hex pair
  };

  function readParams() {
    var raw = new URLSearchParams(location.search).get("colors");
    if (!raw) return;
    var colors = [];
    raw.split("-").forEach(function (part) {
      var hex = C.normalizeHex(part);
      if (hex && colors.indexOf(hex) < 0) colors.push(hex);
    });
    if (colors.length >= 2) state.colors = colors;
  }

  function writeParams() {
    var query =
      "?colors=" +
      state.colors
        .map(function (hex) {
          return hex.slice(1);
        })
        .join("-");
    history.replaceState(null, "", query);
  }

  // --- combinations ---------------------------------------------------------

  function getLevel(ratio) {
    // Strict > thresholds, verbatim from the reference app's getLevel.
    if (ratio > 7) return "AAA";
    if (ratio > 4.5) return "AA";
    if (ratio > 3) return "AA Large";
    return "Fail";
  }

  // Ordered fg/bg pairs above the threshold, best contrast first.
  function combos() {
    var out = [];
    state.colors.forEach(function (fg) {
      state.colors.forEach(function (bg) {
        if (fg === bg) return;
        var ratio = C.contrastRatio(fg, bg);
        if (ratio > state.threshold) out.push({ fg: fg, bg: bg, ratio: ratio });
      });
    });
    out.sort(function (a, b) {
      return b.ratio - a.ratio;
    });
    return out;
  }

  // --- toast ----------------------------------------------------------------

  var toastTimer = null;

  function toast(message) {
    var el = $("toast");
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove("show");
    }, 1800);
  }

  function copyText(text, doneMessage) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () {
          toast(doneMessage);
        },
        function () {
          toast("Copy failed — clipboard blocked");
        }
      );
    } else {
      toast("Copy failed — clipboard unavailable");
    }
  }

  // --- rendering -------------------------------------------------------------

  function renderSwatches() {
    var list = $("swatchList");
    list.textContent = "";
    state.colors.forEach(function (hex, index) {
      var item = document.createElement("div");
      item.className = "swatch";

      var picker = document.createElement("input");
      picker.type = "color";
      picker.value = hex;
      picker.setAttribute("aria-label", "Pick color " + (index + 1));
      picker.addEventListener("input", function () {
        commitColor(index, picker.value);
      });

      var field = document.createElement("input");
      field.type = "text";
      field.className = "swatch-hex";
      field.value = hex;
      field.spellcheck = false;
      field.setAttribute("aria-label", "Hex for color " + (index + 1));
      field.addEventListener("change", function () {
        var normalized = C.normalizeHex(field.value);
        if (normalized) {
          commitColor(index, normalized);
        } else {
          field.value = state.colors[index];
          toast("Invalid hex: " + field.value);
        }
      });

      var remove = document.createElement("button");
      remove.type = "button";
      remove.className = "swatch-remove";
      remove.textContent = "×";
      remove.setAttribute("aria-label", "Remove " + hex);
      remove.disabled = state.colors.length <= 2;
      remove.addEventListener("click", function () {
        state.colors.splice(index, 1);
        update();
      });

      item.appendChild(picker);
      item.appendChild(field);
      item.appendChild(remove);
      list.appendChild(item);
    });
  }

  function renderPair() {
    var pair = state.selected;
    var sample = $("pairSample");
    if (!pair) {
      sample.hidden = true;
      return;
    }
    sample.hidden = false;
    var ratio = C.contrastRatio(pair.fg, pair.bg);

    sample.style.color = pair.fg;
    sample.style.background = pair.bg;
    $("pairRatio").textContent = C.formatRatio(ratio);
    $("pairLevel").textContent = getLevel(ratio);
    $("pairHexes").textContent = pair.fg + " on " + pair.bg;

    var solid = $("mockSolid");
    solid.style.background = pair.fg;
    solid.style.color = pair.bg;
    solid.style.borderColor = pair.fg;
    var outline = $("mockOutline");
    outline.style.color = pair.fg;
    outline.style.borderColor = pair.fg;
    $("mockTag").style.borderColor = pair.fg;
    $("mockField").style.borderColor = pair.fg;
  }

  function renderCombos() {
    var grid = $("combosGrid");
    grid.textContent = "";
    var pairs = combos();
    $("comboCount").textContent =
      pairs.length +
      " of " +
      state.colors.length * (state.colors.length - 1) +
      " pairings";

    if (!pairs.length) {
      var empty = document.createElement("p");
      empty.className = "combos-empty";
      empty.textContent = "No pairing clears this level — add or edit colors.";
      grid.appendChild(empty);
      return;
    }

    pairs.forEach(function (pair) {
      var tile = document.createElement("button");
      tile.type = "button";
      tile.className = "combo-tile";
      var isSelected =
        state.selected &&
        state.selected.fg === pair.fg &&
        state.selected.bg === pair.bg;
      if (isSelected) tile.classList.add("selected");
      tile.style.color = pair.fg;
      tile.style.background = pair.bg;
      tile.setAttribute(
        "aria-label",
        pair.fg +
          " on " +
          pair.bg +
          ", contrast " +
          C.formatRatio(pair.ratio) +
          ", " +
          getLevel(pair.ratio)
      );

      var aa = document.createElement("span");
      aa.className = "combo-aa";
      aa.textContent = "Aa";
      var meta = document.createElement("span");
      meta.className = "combo-meta";
      meta.textContent = C.formatRatio(pair.ratio) + " " + getLevel(pair.ratio);
      var hexes = document.createElement("span");
      hexes.className = "combo-hexes";
      hexes.textContent = pair.fg + " / " + pair.bg;

      tile.appendChild(aa);
      tile.appendChild(meta);
      tile.appendChild(hexes);
      tile.addEventListener("click", function () {
        state.selected = { fg: pair.fg, bg: pair.bg };
        renderPair();
        renderCombos();
      });
      grid.appendChild(tile);
    });
  }

  function ensureSelection() {
    var pairs = combos();
    var valid =
      state.selected &&
      state.colors.indexOf(state.selected.fg) >= 0 &&
      state.colors.indexOf(state.selected.bg) >= 0;
    if (!valid) {
      state.selected = pairs.length
        ? { fg: pairs[0].fg, bg: pairs[0].bg }
        : null;
    }
  }

  function render() {
    ensureSelection();
    renderSwatches();
    renderPair();
    renderCombos();
  }

  function update() {
    render();
    writeParams();
  }

  // --- actions ---------------------------------------------------------------

  function commitColor(index, hex) {
    state.colors[index] = C.normalizeHex(hex);
    update();
  }

  function random() {
    // The reference rule, verbatim: random base + hello-color derived text.
    var base = randomHex();
    state.colors = [base, helloText(base)];
    state.selected = null; // reselect the best pairing of the new pair
    update();
  }

  function addColor() {
    var next = nextColor();
    if (!next) {
      toast("Palette already holds every candidate");
      return;
    }
    state.colors.push(next);
    update();
  }

  function copyCss() {
    if (!state.selected) return;
    copyText(
      "color: " +
        state.selected.fg +
        ";\nbackground-color: " +
        state.selected.bg +
        ";",
      "CSS copied"
    );
  }

  function swapPair() {
    if (!state.selected) return;
    state.selected = { fg: state.selected.bg, bg: state.selected.fg };
    renderPair();
    renderCombos();
  }

  // --- wiring ----------------------------------------------------------------

  $("randomBtn").addEventListener("click", random);
  $("addBtn").addEventListener("click", addColor);
  $("shareBtn").addEventListener("click", function () {
    copyText(location.href, "Link copied");
  });
  $("copyCssBtn").addEventListener("click", copyCss);
  $("swapBtn").addEventListener("click", swapPair);

  var filterButtons = Array.prototype.slice.call(
    document.querySelectorAll(".filters .mini-button")
  );
  filterButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      state.threshold = parseFloat(button.dataset.threshold);
      filterButtons.forEach(function (other) {
        other.setAttribute("aria-pressed", String(other === button));
      });
      render();
    });
  });

  window.addEventListener("popstate", function () {
    readParams();
    render();
  });

  readParams();
  render();
  writeParams();
})();
