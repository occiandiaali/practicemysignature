import {
  loadTF,
  extractGeometricFeatures,
  extractPixelEmbedding,
  buildFeatureVector,
  cosineSimilarity,
  compareMetrics,
  scoreLabel,
} from "./analyze.js";

import logo from "./assets/logo.png";

export function renderApp({
  initCanvas,
  saveSig,
  getAllSigs,
  clearAll,
  saveReference,
  getReference,
  clearReference,
}) {
  const app = document.getElementById("app");
  // <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
  //   <path d="M4 22 Q8 10 14 8 Q20 6 22 14 Q24 20 18 22 Q12 24 10 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/>
  //   <path d="M17 22 L24 24" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
  // </svg>

  app.innerHTML = `
    <div class="page">

      <!-- Header -->
      <header class="header">
        <div class="logo">
          <img src=${logo} alt="Logo" width="28" height="28"/>
          <span class="logo-text">PracticeMySignature</span>
        </div>
        <p class="tagline">Practice your signature. Own your mark.</p>
      </header>

      <!-- Mode tabs -->
      <div class="mode-tabs" role="tablist">
        <button class="mode-tab active" id="tab-practice" role="tab" aria-selected="true"  aria-controls="panel-practice">Practice</button>
        <button class="mode-tab"        id="tab-analyse"  role="tab" aria-selected="false" aria-controls="panel-analyse">Analyse</button>
      </div>

      <!-- ══ PRACTICE PANEL ══ -->
      <div id="panel-practice" role="tabpanel" aria-labelledby="tab-practice">
        <main class="main">
          <div class="toolbar" role="toolbar" aria-label="Drawing tools">
            <div class="tool-group" id="ink-colors" role="radiogroup" aria-label="Ink colour">
              <button class="color-btn active" data-color="#1a1209" aria-label="Black ink"  aria-checked="true"  role="radio" style="--c:#1a1209"></button>
              <button class="color-btn"        data-color="#1b3a6b" aria-label="Navy ink"   aria-checked="false" role="radio" style="--c:#1b3a6b"></button>
              <button class="color-btn"        data-color="#7c1515" aria-label="Red ink"    aria-checked="false" role="radio" style="--c:#7c1515"></button>
              <button class="color-btn"        data-color="#1a4d2e" aria-label="Green ink"  aria-checked="false" role="radio" style="--c:#1a4d2e"></button>
            </div>
            <div class="tool-group tool-actions">
              <button class="tool-btn" id="btn-undo" title="Undo" aria-label="Undo">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8 Q3 3 8 3 Q13 3 13 8 Q13 13 8 13 Q5.5 13 4 11.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/><path d="M3 5 L3 8 L6 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>
              </button>
              <button class="tool-btn" id="btn-clear" title="Clear" aria-label="Clear canvas">
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 3 L13 13 M13 3 L3 13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
              </button>
            </div>
          </div>

          <div class="canvas-wrap" id="canvas-wrap">
            <div class="canvas-baseline"></div>
            <canvas id="sig-canvas" aria-label="Signature canvas"></canvas>
            <div class="canvas-hint" id="canvas-hint">
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M5 15 Q6 8 10 6 Q14 4 15 9 Q16 13 12 15 Q9 17 7 13" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" fill="none"/></svg>
              Sign here
            </div>
          </div>

          <!-- Reference status bar -->
          <div class="ref-status" id="ref-status" aria-live="polite">
            <div class="ref-status-inner" id="ref-inner">
              <span class="ref-label" id="ref-label">No reference set</span>
              <div class="ref-actions">
                <button class="btn-ghost" id="btn-set-ref" title="Use current signature as the reference to compare against">
                  <svg width="13" height="13" viewBox="0 0 13 13" fill="none"><circle cx="6.5" cy="6.5" r="5" stroke="currentColor" stroke-width="1.2"/><path d="M6.5 4 L6.5 9 M4 6.5 L9 6.5" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>
                  Set as reference
                </button>
                <button class="btn-ghost btn-ghost-danger" id="btn-clear-ref" style="display:none">
                  <svg width="13" height="13" viewBox="0 0 13 13" fill="none"><path d="M2 2 L11 11 M11 2 L2 11" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>
                  Clear reference
                </button>
              </div>
            </div>
          </div>

          <div class="actions">
            <button class="btn-secondary" id="btn-download">
              <svg width="15" height="15" viewBox="0 0 15 15" fill="none"><path d="M7.5 2 L7.5 10 M4 7 L7.5 11 L11 7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M2 13 L13 13" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>
              Download
            </button>
            <button class="btn-secondary" id="btn-analyse-now" disabled>
              <svg width="15" height="15" viewBox="0 0 15 15" fill="none"><path d="M2 12 L5 7 L8 9.5 L11 4 L13 6" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>
              Analyse
            </button>
            <button class="btn-primary" id="btn-save">
              <svg width="15" height="15" viewBox="0 0 15 15" fill="none"><path d="M2 2 L11 2 L13 4 L13 13 L2 13 Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" fill="none"/><path d="M5 2 L5 6 L10 6 L10 2" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/><rect x="4" y="9" width="7" height="4" rx="0.5" stroke="currentColor" stroke-width="1.3" fill="none"/></svg>
              Save
            </button>
          </div>
        </main>

        <!-- Inline score result (shown after Analyse) -->
        <div class="score-panel" id="score-panel" hidden>
          <div class="score-header">
            <div class="score-circle-wrap">
              <svg class="score-ring" viewBox="0 0 60 60" aria-hidden="true">
                <circle cx="30" cy="30" r="24" fill="none" stroke="var(--rule)" stroke-width="4"/>
                <circle cx="30" cy="30" r="24" fill="none" stroke-width="4"
                  stroke-linecap="round"
                  id="score-arc"
                  stroke-dasharray="150.796"
                  stroke-dashoffset="150.796"
                  transform="rotate(-90 30 30)"/>
              </svg>
              <span class="score-pct" id="score-pct">—</span>
            </div>
            <div class="score-meta">
              <span class="score-verdict" id="score-verdict"></span>
              <span class="score-vs">vs. your reference</span>
            </div>
          </div>
          <div class="metric-rows" id="metric-rows"></div>
          <p class="score-tip" id="score-tip"></p>
        </div>
      </div>

      <!-- ══ ANALYSE PANEL (history view) ══ -->
      <div id="panel-analyse" role="tabpanel" aria-labelledby="tab-analyse" hidden>
        <section class="gallery-section" aria-label="Saved signatures">

          <div class="ref-preview-wrap" id="ref-preview-wrap" style="display:none">
            <h3 class="section-label">Reference</h3>
            <div class="ref-preview-inner">
              <img id="ref-preview-img" src="" alt="Reference signature" />
              <div class="ref-preview-meta" id="ref-preview-meta"></div>
            </div>
          </div>

          <div class="gallery-header">
            <h2 class="gallery-title">History</h2>
            <button class="btn-danger" id="btn-clear-all">
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M2 3.5 L12 3.5 M5.5 3.5 L5.5 2 L8.5 2 L8.5 3.5 M4 3.5 L4 12 L10 12 L10 3.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>
              Clear all
            </button>
          </div>
          <div class="gallery" id="gallery"></div>
          <p class="gallery-empty" id="gallery-empty">No saved signatures yet.</p>
        </section>
      </div>

      <div class="toast" id="toast" aria-live="polite"></div>

      <footer class="footer">
        <span>All data stored locally on your device — never sent anywhere.</span>
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><rect x="2" y="5" width="8" height="6" rx="1" stroke="currentColor" stroke-width="1.1"/><path d="M4 5 L4 3.5 Q4 1 6 1 Q8 1 8 3.5 L8 5" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" fill="none"/></svg>
      </footer>
    </div>
  `;

  // ── canvas ────────────────────────────────────────────────────────────────
  const canvasEl = document.getElementById("sig-canvas");
  const hint = document.getElementById("canvas-hint");
  const sig = initCanvas(canvasEl);

  canvasEl.addEventListener("mousedown", hideHint, { once: true });
  canvasEl.addEventListener("touchstart", hideHint, { once: true });
  function hideHint() {
    hint.classList.add("hidden");
  }

  // ── tabs ──────────────────────────────────────────────────────────────────
  document
    .getElementById("tab-practice")
    .addEventListener("click", () => switchTab("practice"));
  document.getElementById("tab-analyse").addEventListener("click", () => {
    switchTab("analyse");
    refreshGallery();
    refreshRefPreview();
  });

  function switchTab(t) {
    document
      .getElementById("tab-practice")
      .classList.toggle("active", t === "practice");
    document
      .getElementById("tab-analyse")
      .classList.toggle("active", t === "analyse");
    document
      .getElementById("tab-practice")
      .setAttribute("aria-selected", t === "practice");
    document
      .getElementById("tab-analyse")
      .setAttribute("aria-selected", t === "analyse");
    document.getElementById("panel-practice").hidden = t !== "practice";
    document.getElementById("panel-analyse").hidden = t !== "analyse";
  }

  // ── color picker ──────────────────────────────────────────────────────────
  document.getElementById("ink-colors").addEventListener("click", (e) => {
    const btn = e.target.closest(".color-btn");
    if (!btn) return;
    document.querySelectorAll(".color-btn").forEach((b) => {
      b.classList.remove("active");
      b.setAttribute("aria-checked", "false");
    });
    btn.classList.add("active");
    btn.setAttribute("aria-checked", "true");
    sig.setColor(btn.dataset.color);
  });

  // ── undo / clear ──────────────────────────────────────────────────────────
  document
    .getElementById("btn-undo")
    .addEventListener("click", () => sig.undo());
  document.getElementById("btn-clear").addEventListener("click", () => {
    sig.clear();
    hint.classList.remove("hidden");
    hideScorePanel();
  });

  // ── analyse button enable/disable ─────────────────────────────────────────
  let referenceLoaded = false;

  async function checkRef() {
    const ref = await getReference();
    referenceLoaded = !!ref;
    document.getElementById("btn-analyse-now").disabled = !ref;
    document.getElementById("btn-clear-ref").style.display = ref
      ? "inline-flex"
      : "none";
    document.getElementById("ref-label").textContent = ref
      ? `Reference set — ${formatDate(ref.createdAt)}`
      : "No reference set";
  }
  checkRef();

  // ── set reference ─────────────────────────────────────────────────────────
  document.getElementById("btn-set-ref").addEventListener("click", async () => {
    if (sig.isEmpty()) {
      showToast("Draw a signature first.", "warn");
      return;
    }
    showToast("Processing reference…", "info");
    try {
      const strokes = sig.getStrokes();
      const { w, h } = sig.getCanvasSize();
      const geo = extractGeometricFeatures(strokes, w, h);
      const pixels = await extractPixelEmbedding(sig.toDataURL());
      const fv = buildFeatureVector(geo, pixels);
      await saveReference(sig.toDataURL(), geo, fv);
      await checkRef();
      showToast("Reference saved!");
      sig.clear();
      hint.classList.remove("hidden");
      hideScorePanel();
    } catch (err) {
      console.error(err);
      showToast("Error saving reference.", "warn");
    }
  });

  // ── clear reference ───────────────────────────────────────────────────────
  document
    .getElementById("btn-clear-ref")
    .addEventListener("click", async () => {
      if (!confirm("Clear your reference signature?")) return;
      await clearReference();
      await checkRef();
      hideScorePanel();
      showToast("Reference cleared.");
    });

  // ── analyse ───────────────────────────────────────────────────────────────
  document
    .getElementById("btn-analyse-now")
    .addEventListener("click", async () => {
      if (sig.isEmpty()) {
        showToast("Nothing to analyse yet.", "warn");
        return;
      }
      const ref = await getReference();
      if (!ref) {
        showToast("Set a reference first.", "warn");
        return;
      }

      showToast("Analysing…", "info");
      try {
        const strokes = sig.getStrokes();
        const { w, h } = sig.getCanvasSize();
        const geo = extractGeometricFeatures(strokes, w, h);
        const pixels = await extractPixelEmbedding(sig.toDataURL());
        const fv = buildFeatureVector(geo, pixels);

        const sim = await cosineSimilarity(ref.featureVector, fv);
        const metrics = compareMetrics(ref.geoFeatures, geo);
        renderScorePanel(sim, metrics);
        showToast("Done!");
      } catch (err) {
        console.error(err);
        showToast("Analysis failed. Check console.", "warn");
      }
    });

  // ── save ──────────────────────────────────────────────────────────────────
  document.getElementById("btn-save").addEventListener("click", async () => {
    if (sig.isEmpty()) {
      showToast("Canvas is empty.", "warn");
      return;
    }
    try {
      const strokes = sig.getStrokes();
      const { w, h } = sig.getCanvasSize();
      const geo = extractGeometricFeatures(strokes, w, h);
      const pixels = await extractPixelEmbedding(sig.toDataURL());
      const fv = buildFeatureVector(geo, pixels);
      await saveSig(sig.toDataURL(), geo, fv);
      showToast("Signature saved!");
      sig.clear();
      hint.classList.remove("hidden");
      hideScorePanel();
      await refreshGallery();
    } catch (err) {
      console.error(err);
      // fallback: save without analysis data
      await saveSig(sig.toDataURL(), null, null);
      showToast("Saved (without analysis data).");
      sig.clear();
      hint.classList.remove("hidden");
    }
  });

  // ── download ──────────────────────────────────────────────────────────────
  document.getElementById("btn-download").addEventListener("click", () => {
    if (sig.isEmpty()) {
      showToast("Nothing to download.", "warn");
      return;
    }
    const a = document.createElement("a");
    a.href = sig.toDataURL();
    a.download = `signature-${Date.now()}.png`;
    a.click();
    showToast("Downloaded!");
  });

  // ── clear all ─────────────────────────────────────────────────────────────
  document
    .getElementById("btn-clear-all")
    .addEventListener("click", async () => {
      if (!confirm("Delete all saved signatures? This cannot be undone."))
        return;
      await clearAll();
      await refreshGallery();
      showToast("All signatures deleted.");
    });

  // ── score panel ───────────────────────────────────────────────────────────
  function renderScorePanel(sim, metrics) {
    const panel = document.getElementById("score-panel");
    const pctEl = document.getElementById("score-pct");
    const arcEl = document.getElementById("score-arc");
    const verdict = document.getElementById("score-verdict");
    const rowsEl = document.getElementById("metric-rows");
    const tipEl = document.getElementById("score-tip");

    panel.hidden = false;

    const pct = Math.round(sim * 100);
    pctEl.textContent = pct + "%";

    // arc: circumference = 2π×24 ≈ 150.796
    const circ = 150.796;
    arcEl.style.strokeDashoffset = circ * (1 - sim);
    const lbl = scoreLabel(sim);
    arcEl.style.stroke =
      lbl.cls === "score-excellent"
        ? "#1a4d2e"
        : lbl.cls === "score-good"
          ? "#1b3a6b"
          : lbl.cls === "score-fair"
            ? "#8c5a00"
            : "#7c1515";
    verdict.textContent = lbl.text;
    verdict.className = "score-verdict " + lbl.cls;

    // metric rows
    rowsEl.innerHTML = metrics
      .map((m) => {
        const w = Math.round(m.score * 100);
        return `
        <div class="metric-row">
          <span class="metric-label">${m.icon} ${m.label}</span>
          <div class="metric-bar-track">
            <div class="metric-bar-fill" style="width:${w}%;--bar-clr:${barColor(m.score)}"></div>
          </div>
          <span class="metric-pct">${w}%</span>
        </div>`;
      })
      .join("");

    // tip: pick the weakest metric
    const worst = [...metrics].sort((a, b) => a.score - b.score)[0];
    tipEl.textContent =
      worst.score < 0.7
        ? `Tip: focus on your ${worst.label.toLowerCase()}.`
        : "";
  }

  function hideScorePanel() {
    document.getElementById("score-panel").hidden = true;
  }

  function barColor(score) {
    if (score >= 0.85) return "#1a4d2e";
    if (score >= 0.65) return "#1b3a6b";
    if (score >= 0.45) return "#8c5a00";
    return "#7c1515";
  }

  // ── gallery ───────────────────────────────────────────────────────────────
  async function refreshGallery() {
    const sigs = await getAllSigs();
    const ref = await getReference();
    const gallery = document.getElementById("gallery");
    const empty = document.getElementById("gallery-empty");

    if (!sigs.length) {
      gallery.innerHTML = "";
      empty.style.display = "block";
      return;
    }
    empty.style.display = "none";

    gallery.innerHTML = await Promise.all(
      sigs.map(async (s, i) => {
        let scoreHTML = "";
        if (ref && s.featureVector && ref.featureVector) {
          try {
            const sim = await cosineSimilarity(
              ref.featureVector,
              s.featureVector,
            );
            const pct = Math.round(sim * 100);
            const lbl = scoreLabel(sim);
            scoreHTML = `<div class="card-score ${lbl.cls}">${pct}%</div>`;
          } catch (_) {}
        }
        return `
        <figure class="sig-card" data-id="${s.id}">
          ${scoreHTML}
          <img src="${s.dataURL}" alt="Saved signature ${sigs.length - i}" loading="lazy" />
          <figcaption>${formatDate(s.createdAt)}</figcaption>
          <button class="card-dl" aria-label="Download" data-url="${s.dataURL}" data-id="${s.id}">
            <svg width="13" height="13" viewBox="0 0 13 13" fill="none"><path d="M6.5 1 L6.5 9 M3.5 6.5 L6.5 10 L9.5 6.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/><path d="M1 12 L12 12" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>
          </button>
        </figure>`;
      }),
    ).then((arr) => arr.join(""));

    gallery.querySelectorAll(".card-dl").forEach((btn) => {
      btn.addEventListener("click", () => {
        const a = document.createElement("a");
        a.href = btn.dataset.url;
        a.download = `signature-${btn.dataset.id}.png`;
        a.click();
      });
    });
  }

  // ── ref preview (analyse tab) ─────────────────────────────────────────────
  async function refreshRefPreview() {
    const ref = await getReference();
    const wrap = document.getElementById("ref-preview-wrap");
    if (!ref) {
      wrap.style.display = "none";
      return;
    }
    wrap.style.display = "block";
    document.getElementById("ref-preview-img").src = ref.dataURL;
    document.getElementById("ref-preview-meta").textContent =
      `Set ${formatDate(ref.createdAt)}`;
  }

  // ── toast ─────────────────────────────────────────────────────────────────
  let toastTimer;
  function showToast(msg, type = "ok") {
    const t = document.getElementById("toast");
    t.textContent = msg;
    t.className = `toast visible ${type}`;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("visible"), 2600);
  }

  function formatDate(ts) {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(ts));
  }

  // kick-off: preload TF.js in background
  loadTF().catch(() => {});
  refreshGallery();
  checkRef();
}
