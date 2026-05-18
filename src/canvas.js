export function initCanvas(canvasEl, opts = {}) {
  // willReadFrequently: true tells the browser we'll call getImageData often,
  // keeping the backing store in CPU memory and silencing the console warning.
  const ctx = canvasEl.getContext("2d", { willReadFrequently: true });
  let drawing = false;
  let points = [];
  let history = []; // array of ImageData snapshots for undo
  let inkColor = opts.inkColor || "#1a1209";

  // ── sizing ──────────────────────────────────────────────────────────────
  function resize() {
    const rect = canvasEl.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = rect.width;
    const h = rect.height;

    // Guard: skip when the parent has no layout yet (first paint) or while
    // its panel is hidden by a tab switch — both produce w/h === 0 and would
    // cause an IndexSizeError from getImageData on a zero-dimension canvas.
    if (w === 0 || h === 0) return;

    // Snapshot current pixels into a temporary canvas BEFORE we resize
    // (assigning new width/height always clears the bitmap). We use drawImage
    // here rather than getImageData so we never read from a zero-size source.
    const hadContent = canvasEl.width > 0 && canvasEl.height > 0;
    const tmp = document.createElement("canvas");
    if (hadContent) {
      tmp.width = canvasEl.width;
      tmp.height = canvasEl.height;
      tmp.getContext("2d").drawImage(canvasEl, 0, 0);
    }

    canvasEl.width = w * dpr;
    canvasEl.height = h * dpr;
    canvasEl.style.width = w + "px";
    canvasEl.style.height = h + "px";
    ctx.scale(dpr, dpr);

    // Restore the snapshot scaled to the new logical size
    if (hadContent) ctx.drawImage(tmp, 0, 0, w, h);
  }

  const ro = new ResizeObserver(resize);
  ro.observe(canvasEl.parentElement);
  resize();

  // ── coordinate helpers ───────────────────────────────────────────────────
  function getPos(e) {
    const rect = canvasEl.getBoundingClientRect();
    if (e.touches) {
      const t = e.touches[0];
      return {
        x: t.clientX - rect.left,
        y: t.clientY - rect.top,
        p: t.force || 0.5,
      };
    }
    return { x: e.clientX - rect.left, y: e.clientY - rect.top, p: 0.5 };
  }

  // ── smooth catmull-rom stroke ─────────────────────────────────────────────
  function drawStroke() {
    if (points.length < 2) return;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = inkColor;

    if (points.length === 2) {
      ctx.beginPath();
      ctx.lineWidth = 1.5;
      ctx.moveTo(points[0].x, points[0].y);
      ctx.lineTo(points[1].x, points[1].y);
      ctx.stroke();
      ctx.restore();
      return;
    }

    const last = points.length - 1;
    const p0 = points[Math.max(last - 3, 0)];
    const p1 = points[Math.max(last - 2, 0)];
    const p2 = points[last - 1];
    const p3 = points[last];

    // vary width by speed — faster = thinner
    const dist = Math.hypot(p3.x - p2.x, p3.y - p2.y);
    const speed = Math.min(dist / 10, 1);
    const baseW = 2.4;
    const width = Math.max(0.8, baseW * (1 - speed * 0.6));

    ctx.beginPath();
    ctx.lineWidth = width;
    ctx.moveTo(p1.x, p1.y);
    ctx.bezierCurveTo(
      p1.x + (p2.x - p0.x) / 6,
      p1.y + (p2.y - p0.y) / 6,
      p2.x - (p3.x - p1.x) / 6,
      p2.y - (p3.y - p1.y) / 6,
      p2.x,
      p2.y,
    );
    ctx.stroke();
    ctx.restore();
  }

  // ── events ───────────────────────────────────────────────────────────────
  // ── stroke collection (for analysis) ────────────────────────────────────
  let allStrokes = []; // [ [{x,y}, …], … ]  — one array per pen-down
  let currentStroke = [];

  function onStart(e) {
    e.preventDefault();
    // snapshot for undo
    const dpr = window.devicePixelRatio || 1;
    history.push(
      ctx.getImageData(0, 0, canvasEl.width * dpr, canvasEl.height * dpr),
    );
    if (history.length > 30) history.shift();
    drawing = true;
    currentStroke = [];
    const pt = getPos(e);
    points = [pt];
    currentStroke.push({ x: pt.x, y: pt.y });
  }

  function onMove(e) {
    e.preventDefault();
    if (!drawing) return;
    const pt = getPos(e);
    points.push(pt);
    currentStroke.push({ x: pt.x, y: pt.y });
    drawStroke();
  }

  function onEnd(e) {
    e.preventDefault();
    drawing = false;
    if (currentStroke.length > 1) allStrokes.push([...currentStroke]);
    currentStroke = [];
    points = [];
  }

  canvasEl.addEventListener("mousedown", onStart);
  canvasEl.addEventListener("mousemove", onMove);
  canvasEl.addEventListener("mouseup", onEnd);
  canvasEl.addEventListener("mouseleave", onEnd);

  canvasEl.addEventListener("touchstart", onStart, { passive: false });
  canvasEl.addEventListener("touchmove", onMove, { passive: false });
  canvasEl.addEventListener("touchend", onEnd, { passive: false });

  // ── public API ────────────────────────────────────────────────────────────
  function clear() {
    ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
    history = [];
    allStrokes = [];
    currentStroke = [];
  }

  function undo() {
    if (!history.length) return;
    const snap = history.pop();
    ctx.putImageData(snap, 0, 0);
  }

  function isEmpty() {
    const dpr = window.devicePixelRatio || 1;
    const d = ctx.getImageData(
      0,
      0,
      canvasEl.width * dpr,
      canvasEl.height * dpr,
    ).data;
    return !d.some((v) => v !== 0);
  }

  function toDataURL(type = "image/png") {
    // Composite onto white background for export
    const off = document.createElement("canvas");
    const dpr = window.devicePixelRatio || 1;
    off.width = canvasEl.width;
    off.height = canvasEl.height;
    const offCtx = off.getContext("2d");
    offCtx.fillStyle = "#fdfaf4";
    offCtx.fillRect(0, 0, off.width, off.height);
    offCtx.drawImage(canvasEl, 0, 0);
    return off.toDataURL(type);
  }

  function setColor(c) {
    inkColor = c;
  }

  /** Returns a deep copy of all strokes drawn since last clear */
  function getStrokes() {
    return allStrokes.map((s) => s.map((p) => ({ ...p })));
  }

  /** Logical (CSS) size of the canvas */
  function getCanvasSize() {
    return {
      w: parseFloat(canvasEl.style.width),
      h: parseFloat(canvasEl.style.height),
    };
  }

  return {
    clear,
    undo,
    isEmpty,
    toDataURL,
    setColor,
    resize,
    getStrokes,
    getCanvasSize,
  };
}
