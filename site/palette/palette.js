/*
 * palette.js — Colorable / Color Palette Generator interaction logic.
 * Plain <script>, no imports, no bundler, no CDNs. Depends only on the global
 * `window.Contrast` (contrast.js) and the DOM.
 */
(function () {
  "use strict";

  var C = window.Contrast;

  /* ---------------------------------------------------------------- presets */
  // The 8 Micrographic palettes + colorable classic, as {name, hex} rows.
  var PRESETS = {
    orange: [
      { name: "bg", hex: "#ec6c38" },
      { name: "ink", hex: "#fff3e7" },
      { name: "dim", hex: "#ffd9c4" },
      { name: "faint", hex: "#f0956b" },
      { name: "punch", hex: "#ffffff" }
    ],
    paper: [
      { name: "bg", hex: "#efece3" },
      { name: "ink", hex: "#17140f" },
      { name: "dim", hex: "#6f6a5f" },
      { name: "faint", hex: "#c4bfb1" },
      { name: "punch", hex: "#e5551f" }
    ],
    mist: [
      { name: "bg", hex: "#d8d8d2" },
      { name: "ink", hex: "#e8531c" },
      { name: "dim", hex: "#ec764a" },
      { name: "faint", hex: "#efa07d" },
      { name: "punch", hex: "#d43a0a" }
    ],
    lime: [
      { name: "bg", hex: "#0b0b0a" },
      { name: "ink", hex: "#d9f118" },
      { name: "dim", hex: "#b3c514" },
      { name: "faint", hex: "#464a0e" },
      { name: "punch", hex: "#f2ff62" }
    ],
    charcoal: [
      { name: "bg", hex: "#3f4245" },
      { name: "ink", hex: "#e6e2d6" },
      { name: "dim", hex: "#b3aea1" },
      { name: "faint", hex: "#6a6d6e" },
      { name: "punch", hex: "#ffffff" }
    ],
    olive: [
      { name: "bg", hex: "#70756e" },
      { name: "ink", hex: "#17190f" },
      { name: "dim", hex: "#2e3527" },
      { name: "faint", hex: "#8e938c" },
      { name: "punch", hex: "#0c0e08" }
    ],
    acid: [
      { name: "bg", hex: "#a8d243" },
      { name: "ink", hex: "#131708" },
      { name: "dim", hex: "#33430f" },
      { name: "faint", hex: "#86b038" },
      { name: "punch", hex: "#000000" }
    ],
    lavender: [
      { name: "bg", hex: "#c9c6ce" },
      { name: "ink", hex: "#17151a" },
      { name: "dim", hex: "#57535e" },
      { name: "faint", hex: "#a9a5b0" },
      { name: "punch", hex: "#000000" }
    ],
    classic: [
      { name: "212", hex: "#212121" },
      { name: "333", hex: "#333333" },
      { name: "444", hex: "#444444" },
      { name: "666", hex: "#666666" },
      { name: "999", hex: "#999999" },
      { name: "ccc", hex: "#cccccc" },
      { name: "eee", hex: "#eeeeee" },
      { name: "fff", hex: "#ffffff" }
    ]
  };

  /* ------------------------------------------------------------------ state */
  var uid = 0;
  var state = {
    swatches: [], // [{ id, name, hex }]
    threshold: 1
  };

  /* -------------------------------------------------------------- dom refs */
  var $ = function (id) {
    return document.getElementById(id);
  };
  var els = {
    presetSelect: $("presetSelect"),
    addSwatchBtn: $("addSwatchBtn"),
    randomBtn: $("randomBtn"),
    swatchList: $("swatchList"),
    thresholdRange: $("thresholdRange"),
    thresholdNum: $("thresholdNum"),
    filterButtons: document.querySelectorAll(".filter-buttons [data-threshold]"),
    copyJsonBtn: $("copyJsonBtn"),
    downloadJsonBtn: $("downloadJsonBtn"),
    importJsonBtn: $("importJsonBtn"),
    shareBtn: $("shareBtn"),
    readoutCount: $("readoutCount"),
    readoutPairs: $("readoutPairs"),
    matrixWrap: $("matrixWrap"),
    combosWrap: $("combosWrap"),
    combosSub: $("combosSub"),
    importModal: $("importModal"),
    importText: $("importText"),
    importCancel: $("importCancel"),
    importSubmit: $("importSubmit"),
    toast: $("toast")
  };

  /* ---------------------------------------------------------------- helpers */
  // Minimal element builder. Sets attributes in insertion order, so callers
  // pass `type` before `value` for inputs. Never uses innerHTML (injection-safe).
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        var value = attrs[key];
        if (value == null) return;
        if (key === "class") {
          node.className = value;
        } else if (key === "text") {
          node.textContent = value;
        } else if (key === "style") {
          node.setAttribute("style", value);
        } else if (key === "dataset") {
          Object.keys(value).forEach(function (dk) {
            node.dataset[dk] = value[dk];
          });
        } else if (key in node) {
          try {
            node[key] = value;
          } catch (e) {
            node.setAttribute(key, value);
          }
        } else {
          node.setAttribute(key, value);
        }
      });
    }
    if (children != null) {
      (Array.isArray(children) ? children : [children]).forEach(function (child) {
        if (child == null) return;
        node.appendChild(
          typeof child === "string" ? document.createTextNode(child) : child
        );
      });
    }
    return node;
  }

  function clone(rows) {
    return rows.map(function (r) {
      return { id: ++uid, name: r.name, hex: C.normalizeHex(r.hex) || "#000000" };
    });
  }

  var toastTimer = null;
  function toast(message) {
    els.toast.textContent = message;
    els.toast.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.classList.remove("show");
    }, 2200);
  }

  function copyText(text, okMessage) {
    function fallback() {
      var area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      var ok = false;
      try {
        ok = document.execCommand("copy");
      } catch (e) {
        ok = false;
      }
      document.body.removeChild(area);
      toast(ok ? okMessage : "Copy failed — copy manually");
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        function () {
          toast(okMessage);
        },
        fallback
      );
    } else {
      fallback();
    }
  }

  /* --------------------------------------------------------- share / url */
  function baseUrl() {
    return location.href.split("#")[0].split("?")[0];
  }

  function buildQuery() {
    var colors = state.swatches
      .map(function (s) {
        return s.hex.replace("#", "");
      })
      .join(",");
    var names = state.swatches
      .map(function (s) {
        return encodeURIComponent(s.name);
      })
      .join(",");
    return "colors=" + colors + "&names=" + names;
  }

  function shareLink() {
    return baseUrl() + "?" + buildQuery();
  }

  function syncUrl() {
    try {
      history.replaceState(null, "", baseUrl() + "?" + buildQuery());
    } catch (e) {
      /* file:// may block replaceState; the Copy link button still works. */
    }
  }

  function parseUrl() {
    var params;
    try {
      params = new URLSearchParams(location.search);
    } catch (e) {
      return null;
    }
    var colorsRaw = params.get("colors");
    if (!colorsRaw) return null;
    var hexes = colorsRaw.split(",");
    // Read `names` from the raw query rather than params.get(): buildQuery
    // encodeURIComponent()s each name (so a literal comma is "%2C") and joins
    // with ",". URLSearchParams would pre-decode "%2C" back into a real comma
    // before we split, corrupting names that contain commas. Splitting the raw
    // (still-encoded) value on "," and decoding each part once is the exact
    // inverse of buildQuery.
    var namesMatch = /[?&]names=([^&#]*)/.exec(location.search);
    var names = namesMatch
      ? namesMatch[1].split(",").map(function (n) {
          try {
            return decodeURIComponent(n);
          } catch (e) {
            return n;
          }
        })
      : [];
    var swatches = [];
    hexes.forEach(function (h, i) {
      var norm = C.normalizeHex(h);
      if (!norm) return;
      var name = names[i] != null && names[i] !== "" ? names[i] : "c" + (swatches.length + 1);
      swatches.push({ id: ++uid, name: name, hex: norm });
    });
    return swatches.length >= 2 ? swatches : null;
  }

  /* -------------------------------------------------- swatch card rendering */
  function renderSwatches() {
    els.swatchList.textContent = "";
    var canRemove = state.swatches.length > 2;

    state.swatches.forEach(function (swatch) {
      var rgb = C.hexToRgb(swatch.hex);
      var hsl = C.rgbToHsl(rgb);

      var chip = el("span", {
        class: "swatch-chip",
        style: "background:" + swatch.hex + ";",
        "aria-hidden": "true"
      });

      var nameInput = el("input", {
        class: "swatch-name",
        type: "text",
        value: swatch.name,
        spellcheck: "false",
        autocomplete: "off",
        maxlength: "24",
        "aria-label": "Name for swatch " + swatch.name
      });

      var removeBtn = el(
        "button",
        {
          class: "swatch-remove",
          type: "button",
          "aria-label": "Remove swatch " + swatch.name,
          disabled: !canRemove
        },
        "✕"
      );

      var hexInput = el("input", {
        class: "swatch-hex",
        type: "text",
        value: swatch.hex,
        spellcheck: "false",
        autocomplete: "off",
        maxlength: "7",
        "aria-label": "Hex value for swatch " + swatch.name
      });

      var colorInput = el("input", {
        class: "swatch-color",
        type: "color",
        value: swatch.hex,
        "aria-label": "Color picker for swatch " + swatch.name
      });

      var sliders = {};
      function sliderRow(key, label, max) {
        var range = el("input", {
          type: "range",
          min: "0",
          max: String(max),
          step: "1",
          value: String(hsl[key]),
          "aria-label": label + " for swatch " + swatch.name
        });
        var output = el("output", { text: String(hsl[key]) });
        sliders[key] = { range: range, output: output };
        return el("label", { class: "slider-row" }, [
          el("span", { text: label[0], "aria-hidden": "true" }),
          range,
          output
        ]);
      }

      var hueRow = sliderRow("h", "Hue", 360);
      var satRow = sliderRow("s", "Saturation", 100);
      var lightRow = sliderRow("l", "Lightness", 100);

      var card = el("div", { class: "swatch-card" }, [
        el("div", { class: "swatch-head" }, [chip, nameInput, removeBtn]),
        el("div", { class: "swatch-hex-row" }, [hexInput, colorInput]),
        el("div", { class: "swatch-sliders" }, [hueRow, satRow, lightRow])
      ]);

      // -- keep the card's own controls in sync without a full rebuild --
      function applyHex(hex, opts) {
        opts = opts || {};
        swatch.hex = hex;
        chip.style.background = hex;
        if (!opts.skipHex) hexInput.value = hex;
        hexInput.classList.remove("invalid");
        if (!opts.skipColor) colorInput.value = hex;
        if (!opts.skipSliders) {
          var h = C.rgbToHsl(C.hexToRgb(hex));
          sliders.h.range.value = String(h.h);
          sliders.h.output.textContent = String(h.h);
          sliders.s.range.value = String(h.s);
          sliders.s.output.textContent = String(h.s);
          sliders.l.range.value = String(h.l);
          sliders.l.output.textContent = String(h.l);
        }
        renderDerived();
      }

      nameInput.addEventListener("input", function () {
        swatch.name = nameInput.value;
        renderDerived();
      });

      removeBtn.addEventListener("click", function () {
        if (state.swatches.length <= 2) {
          toast("Minimum of 2 swatches");
          return;
        }
        state.swatches = state.swatches.filter(function (s) {
          return s.id !== swatch.id;
        });
        renderSwatches();
        renderDerived();
        toast("Swatch removed");
      });

      hexInput.addEventListener("input", function () {
        var norm = C.normalizeHex(hexInput.value);
        if (norm) {
          applyHex(norm, { skipHex: true });
        } else {
          hexInput.classList.add("invalid");
        }
      });
      hexInput.addEventListener("blur", function () {
        if (!C.normalizeHex(hexInput.value)) {
          hexInput.value = swatch.hex; // revert invalid entry
          hexInput.classList.remove("invalid");
        }
      });

      colorInput.addEventListener("input", function () {
        var norm = C.normalizeHex(colorInput.value);
        if (norm) applyHex(norm, { skipColor: true });
      });

      function onSlider() {
        var next = C.hslToRgb({
          h: Number(sliders.h.range.value),
          s: Number(sliders.s.range.value),
          l: Number(sliders.l.range.value)
        });
        sliders.h.output.textContent = sliders.h.range.value;
        sliders.s.output.textContent = sliders.s.range.value;
        sliders.l.output.textContent = sliders.l.range.value;
        applyHex(C.rgbToHex(next), { skipSliders: true });
      }
      sliders.h.range.addEventListener("input", onSlider);
      sliders.s.range.addEventListener("input", onSlider);
      sliders.l.range.addEventListener("input", onSlider);

      els.swatchList.appendChild(card);
    });
  }

  /* --------------------------------------------------------- matrix render */
  function axisCell(swatch, scope) {
    return el("th", { scope: scope, class: "matrix-axis" }, [
      el("div", { class: "axis-inner" }, [
        el("span", {
          class: "axis-chip",
          style: "background:" + swatch.hex + ";",
          "aria-hidden": "true"
        }),
        el("span", { class: "axis-text" }, [
          el("span", { class: "axis-name", text: swatch.name }),
          el("span", { class: "axis-hex", text: swatch.hex })
        ])
      ])
    ]);
  }

  function renderMatrix() {
    els.matrixWrap.textContent = "";
    var swatches = state.swatches;

    var headRow = el("tr", null, [
      el("th", { class: "matrix-corner", scope: "col" }, "FG \\ BG")
    ]);
    swatches.forEach(function (bg) {
      headRow.appendChild(axisCell(bg, "col"));
    });

    var body = el("tbody");
    swatches.forEach(function (fg) {
      var row = el("tr", null, [axisCell(fg, "row")]);
      swatches.forEach(function (bg) {
        var ratio = C.contrastRatio(fg.hex, bg.hex);
        var tier = C.tier(ratio);
        var isSelf = fg.id === bg.id;
        var stateTitle =
          tier === "aaa"
            ? "AAA (>= 7)"
            : tier === "aa"
            ? "AA (>= 4.5)"
            : tier === "large"
            ? "AA Large only (>= 3)"
            : "Fail (< 3)";
        var cell = el(
          "td",
          {
            style: "background:" + bg.hex + ";color:" + fg.hex + ";",
            title: fg.name + " on " + bg.name + " — " + C.formatRatio(ratio) + " : 1"
          },
          [
            el("span", { class: "cell-ratio", text: C.formatRatio(ratio) }),
            isSelf ? el("div", { class: "cell-self", text: "same" }) : null,
            el("span", {
              class: "cell-state tier-" + tier,
              title: stateTitle,
              "aria-hidden": "true"
            })
          ]
        );
        row.appendChild(cell);
      });
      body.appendChild(row);
    });

    var table = el("table", { class: "matrix" }, [
      el("caption", { class: "sr-only", style: "position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);" },
        "Contrast ratio matrix: foreground rows against background columns."),
      el("thead", null, headRow),
      body
    ]);
    els.matrixWrap.appendChild(table);
  }

  /* ---------------------------------------------------- combinations render */
  function badge(label, passed) {
    return el("span", {
      class: "badge " + (passed ? "pass" : "fail"),
      title: label + (passed ? " pass" : " fail")
    }, label);
  }

  function renderCombinations() {
    els.combosWrap.textContent = "";
    var swatches = state.swatches;
    var threshold = state.threshold;
    var totalPairs = swatches.length * (swatches.length - 1);
    var shown = 0;

    swatches.forEach(function (fg) {
      var combos = [];
      swatches.forEach(function (bg) {
        if (bg.id === fg.id) return;
        var ratio = C.contrastRatio(fg.hex, bg.hex);
        if (ratio + 1e-9 < threshold) return;
        combos.push({ bg: bg, ratio: ratio, score: C.scoreAccessibility(ratio) });
      });
      if (!combos.length) return;
      combos.sort(function (a, b) {
        return b.ratio - a.ratio;
      });
      shown += combos.length;

      var head = el("div", { class: "combo-group-head" }, [
        el("span", {
          class: "combo-group-chip",
          style: "background:" + fg.hex + ";",
          "aria-hidden": "true"
        }),
        el("strong", { text: fg.name }),
        el("code", { text: fg.hex }),
        el("span", {
          class: "combo-count",
          text: combos.length + " of " + (swatches.length - 1)
        })
      ]);

      var list = el("div", { class: "combo-list" });
      combos.forEach(function (combo) {
        var preview = el(
          "div",
          {
            class: "combo-preview",
            style: "background:" + combo.bg.hex + ";color:" + fg.hex + ";"
          },
          [
            el("span", { class: "combo-sample", text: "Ag", "aria-hidden": "true" }),
            el("span", { class: "combo-meta" }, [
              el("span", { class: "combo-label", text: "on " + combo.bg.name }),
              el("span", { class: "combo-hex", text: combo.bg.hex })
            ]),
            el("span", { class: "combo-ratio", text: C.formatRatio(combo.ratio) })
          ]
        );
        var badges = el("div", { class: "combo-badges" }, [
          badge("AA", combo.score.aa),
          badge("AA LG", combo.score.aaLarge),
          badge("AAA", combo.score.aaa),
          badge("AAA LG", combo.score.aaaLarge)
        ]);
        list.appendChild(
          el(
            "div",
            {
              class: "combo-row",
              "aria-label":
                fg.name +
                " on " +
                combo.bg.name +
                " ratio " +
                C.formatRatio(combo.ratio)
            },
            [preview, badges]
          )
        );
      });

      els.combosWrap.appendChild(
        el("div", { class: "combo-group" }, [head, list])
      );
    });

    if (!shown) {
      els.combosWrap.appendChild(
        el("div", {
          class: "combos-empty",
          text: "No combinations at or above " + state.threshold.toFixed(2) + " : 1."
        })
      );
    }

    els.combosSub.textContent =
      "min " + state.threshold.toFixed(2) + " · " + shown + " of " + totalPairs + " pairs";
  }

  /* ---------------------------------------------------------- readout + url */
  function renderReadout() {
    els.readoutCount.textContent = String(state.swatches.length);
    els.readoutPairs.textContent = String(
      state.swatches.length * (state.swatches.length - 1)
    );
  }

  function updateFilterButtons() {
    els.filterButtons.forEach(function (btn) {
      var match = Math.abs(Number(btn.dataset.threshold) - state.threshold) < 1e-9;
      btn.setAttribute("aria-pressed", match ? "true" : "false");
    });
  }

  // Everything that depends on swatch values / threshold, minus the card DOM.
  function renderDerived() {
    renderMatrix();
    renderCombinations();
    renderReadout();
    updateFilterButtons();
    syncUrl();
  }

  function renderAll() {
    renderSwatches();
    renderDerived();
  }

  /* ------------------------------------------------------------- threshold */
  function setThreshold(value) {
    var v = Number(value);
    if (!isFinite(v)) v = 1;
    v = Math.min(21, Math.max(1, v));
    state.threshold = v;
    els.thresholdRange.value = String(v);
    els.thresholdNum.value = v.toFixed(1);
    renderCombinations();
    updateFilterButtons();
  }

  /* ------------------------------------------------------- import / export */
  function paletteJson() {
    return JSON.stringify(
      state.swatches.map(function (s) {
        return { name: s.name, hex: s.hex };
      }),
      null,
      2
    );
  }

  // Flexible parser: array of {name,hex}, array of hex strings, or {name:hex}.
  function parsePaletteJson(text) {
    var data = JSON.parse(text);
    var rows = [];
    if (Array.isArray(data)) {
      data.forEach(function (item, i) {
        if (typeof item === "string") {
          rows.push({ name: "c" + (i + 1), hex: item });
        } else if (item && typeof item === "object") {
          rows.push({ name: item.name || "c" + (i + 1), hex: item.hex });
        }
      });
    } else if (data && typeof data === "object") {
      Object.keys(data).forEach(function (name) {
        rows.push({ name: name, hex: data[name] });
      });
    }
    var valid = [];
    rows.forEach(function (r) {
      var norm = C.normalizeHex(r.hex);
      if (norm) valid.push({ id: ++uid, name: String(r.name), hex: norm });
    });
    return valid;
  }

  function downloadJson() {
    var blob = new Blob([paletteJson()], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = el("a", { href: url, download: "palette.json" });
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
    toast("Downloaded palette.json");
  }

  function openImport() {
    els.importText.value = paletteJson();
    els.importModal.hidden = false;
    els.importText.focus();
    els.importText.select();
  }
  function closeImport() {
    els.importModal.hidden = true;
  }
  function submitImport() {
    var parsed;
    try {
      parsed = parsePaletteJson(els.importText.value);
    } catch (e) {
      toast("Invalid JSON");
      return;
    }
    if (parsed.length < 2) {
      toast("Need at least 2 valid colors");
      return;
    }
    state.swatches = parsed;
    closeImport();
    renderAll();
    toast("Imported " + parsed.length + " swatches");
  }

  /* ------------------------------------------------------------------ init */
  function loadPreset(key) {
    if (!PRESETS[key]) return;
    state.swatches = clone(PRESETS[key]);
    renderAll();
    toast("Loaded preset: " + key);
  }

  // 生成一组和谐且含高对比配对的随机配色（返回 [{name, hex}]）。
  function randomHarmonyPalette() {
    var rand = Math.random;
    var count = 4 + Math.floor(rand() * 3); // 4..6 个
    var h0 = Math.floor(rand() * 360);
    var harmonies = ["mono", "analogous", "complement", "triad"];
    var harmony = harmonies[Math.floor(rand() * harmonies.length)];
    var rows = [];
    for (var i = 0; i < count; i++) {
      // 明度从暗到亮线性铺开(约 12→92)，保证必然存在高对比配对
      var t = count === 1 ? 0.5 : i / (count - 1);
      var l = Math.round(12 + t * 80);
      // 色相按 harmony 规则
      var h;
      if (harmony === "mono") {
        h = h0;
      } else if (harmony === "analogous") {
        h = h0 + (i - (count - 1) / 2) * (18 + rand() * 16); // ±，逐层展开
      } else if (harmony === "complement") {
        h = h0 + (i % 2 === 0 ? 0 : 180);
      } else { // triad
        h = h0 + (i % 3) * 120;
      }
      h = ((Math.round(h) % 360) + 360) % 360;
      // 饱和度中高，暗/亮两端略降更耐看
      var edge = Math.min(t, 1 - t); // 0(端点)..0.5(中间)
      var s = Math.round(48 + edge * 40 + rand() * 12); // ~48..~88
      if (s > 92) s = 92;
      var hex = C.rgbToHex(C.hslToRgb({ h: h, s: s, l: l }));
      rows.push({ name: "c" + (i + 1), hex: hex });
    }
    return rows;
  }

  function applyRandomPalette() {
    var rows = randomHarmonyPalette();
    state.swatches = rows.map(function (r) {
      return { id: ++uid, name: r.name, hex: C.normalizeHex(r.hex) || "#000000" };
    });
    renderAll();
    toast("Random palette generated");
  }

  function addSwatch() {
    var mid = { name: "c" + (state.swatches.length + 1), hex: "#7f7f7f" };
    state.swatches.push({ id: ++uid, name: mid.name, hex: mid.hex });
    renderSwatches();
    renderDerived();
    // focus the hex field of the new card for quick editing
    var cards = els.swatchList.querySelectorAll(".swatch-card");
    var last = cards[cards.length - 1];
    if (last) {
      var hex = last.querySelector(".swatch-hex");
      if (hex) hex.focus();
    }
  }

  function wireEvents() {
    els.presetSelect.addEventListener("change", function () {
      var key = els.presetSelect.value;
      if (key) loadPreset(key);
      els.presetSelect.value = ""; // allow re-selecting the same preset
    });

    els.addSwatchBtn.addEventListener("click", addSwatch);
    els.randomBtn.addEventListener("click", applyRandomPalette);

    els.thresholdRange.addEventListener("input", function () {
      setThreshold(els.thresholdRange.value);
    });
    els.thresholdNum.addEventListener("input", function () {
      setThreshold(els.thresholdNum.value);
    });
    els.filterButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        setThreshold(btn.dataset.threshold);
      });
    });

    els.copyJsonBtn.addEventListener("click", function () {
      copyText(paletteJson(), "Palette JSON copied");
    });
    els.downloadJsonBtn.addEventListener("click", downloadJson);
    els.importJsonBtn.addEventListener("click", openImport);
    els.shareBtn.addEventListener("click", function () {
      copyText(shareLink(), "Share link copied");
    });

    els.importCancel.addEventListener("click", closeImport);
    els.importSubmit.addEventListener("click", submitImport);
    els.importModal.addEventListener("click", function (e) {
      if (e.target === els.importModal) closeImport();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !els.importModal.hidden) closeImport();
    });
  }

  function boot() {
    if (!C) {
      // contrast.js failed to load; surface it rather than failing silently.
      els.matrixWrap.textContent = "Contrast engine failed to load.";
      return;
    }
    var fromUrl = parseUrl();
    state.swatches = fromUrl || clone(PRESETS.orange);
    setThreshold(1);
    wireEvents();
    renderAll();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
