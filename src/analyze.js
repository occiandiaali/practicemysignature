/**
 * analyze.js — Signature consistency analysis using TensorFlow.js
 *
 * Strategy (fully client-side, no model download needed):
 *  1. Geometric features extracted from raw stroke points (fast, deterministic)
 *  2. A 28×28 pixel-density image tensor extracted from the canvas snapshot
 *  3. TF.js used to: normalise tensors, compute cosine similarity between
 *     the reference embedding and the current attempt embedding.
 *
 * Features extracted (all normalised to [0,1] before comparison):
 *   - Aspect ratio of bounding box
 *   - Relative centroid X & Y (within bounding box)
 *   - Stroke count (clamped to 10)
 *   - Total path length (normalised by diagonal)
 *   - Width / height of bounding box relative to canvas
 *   - 28×28 = 784-dim pixel density vector (grayscale, inverted so ink = 1)
 */

let tf = null

export async function loadTF() {
  if (tf) return tf
  // @tensorflow/tfjs is a Vite/npm dep — import it
  tf = await import('@tensorflow/tfjs')
  await tf.ready()
  return tf
}

// ── Geometric feature extraction ─────────────────────────────────────────────
export function extractGeometricFeatures(strokes, canvasW, canvasH) {
  if (!strokes.length) return null

  const allPts = strokes.flat()
  if (allPts.length < 2) return null

  const xs = allPts.map(p => p.x)
  const ys = allPts.map(p => p.y)
  const minX = Math.min(...xs), maxX = Math.max(...xs)
  const minY = Math.min(...ys), maxY = Math.max(...ys)
  const bboxW = maxX - minX || 1
  const bboxH = maxY - minY || 1
  const diag = Math.hypot(canvasW, canvasH) || 1

  // centroid
  const cx = xs.reduce((a, b) => a + b, 0) / xs.length
  const cy = ys.reduce((a, b) => a + b, 0) / ys.length

  // total path length
  let pathLen = 0
  for (const stroke of strokes) {
    for (let i = 1; i < stroke.length; i++) {
      pathLen += Math.hypot(stroke[i].x - stroke[i - 1].x, stroke[i].y - stroke[i - 1].y)
    }
  }

  // aspect ratio (log-scaled so 0.5 wide and 2x wide are equidistant from 1)
  const aspect = bboxW / bboxH

  return {
    aspectRatio:   Math.min(aspect / 4, 1),           // 0-1
    centroidX:     (cx - minX) / bboxW,               // relative to bbox
    centroidY:     (cy - minY) / bboxH,
    strokeCount:   Math.min(strokes.length / 10, 1),  // clamped
    pathLength:    Math.min(pathLen / (diag * 3), 1), // normalised
    bboxRelW:      Math.min(bboxW / canvasW, 1),
    bboxRelH:      Math.min(bboxH / canvasH, 1),
  }
}

// ── 28×28 pixel embedding from a dataURL ─────────────────────────────────────
export async function extractPixelEmbedding(dataURL) {
  await loadTF()
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      try {
        const tensor = tf.tidy(() => {
          // draw to 28×28 offscreen canvas
          const off = document.createElement('canvas')
          off.width = 28; off.height = 28
          const octx = off.getContext('2d')
          octx.fillStyle = '#fdfaf4'
          octx.fillRect(0, 0, 28, 28)
          octx.drawImage(img, 0, 0, 28, 28)
          const raw = tf.browser.fromPixels(off, 1)           // [28,28,1] uint8
          const norm = raw.toFloat().div(255)                  // [28,28,1] 0-1
          const inverted = tf.scalar(1).sub(norm)             // ink → 1, paper → 0
          return inverted.reshape([784])                       // flat vector
        })
        tensor.array().then(arr => {
          tensor.dispose()
          resolve(arr)
        })
      } catch (err) { reject(err) }
    }
    img.onerror = reject
    img.src = dataURL
  })
}

// ── Combine geometric + pixel into one feature vector ────────────────────────
export function buildFeatureVector(geoFeatures, pixelEmbedding) {
  // geometric features weighted 2× to balance vs 784-dim pixel vector
  const geoWeight = 2
  const geo = Object.values(geoFeatures).map(v => v * geoWeight)
  return [...geo, ...pixelEmbedding]
}

// ── Cosine similarity via TF.js ───────────────────────────────────────────────
export async function cosineSimilarity(vecA, vecB) {
  await loadTF()
  return tf.tidy(() => {
    const a = tf.tensor1d(vecA)
    const b = tf.tensor1d(vecB)
    const dot = tf.sum(tf.mul(a, b))
    const normA = tf.norm(a)
    const normB = tf.norm(b)
    const sim = dot.div(normA.mul(normB).add(1e-8))
    return sim.dataSync()[0]
  })
}

// ── Per-metric breakdown (geometric only — human-readable) ────────────────────
export function compareMetrics(refGeo, cmpGeo) {
  if (!refGeo || !cmpGeo) return []

  const metrics = [
    { key: 'aspectRatio',  label: 'Shape proportions',  icon: '⬜' },
    { key: 'bboxRelW',     label: 'Width coverage',      icon: '↔' },
    { key: 'bboxRelH',     label: 'Height coverage',     icon: '↕' },
    { key: 'centroidX',    label: 'Horizontal balance',  icon: '⊕' },
    { key: 'centroidY',    label: 'Vertical balance',    icon: '⊕' },
    { key: 'strokeCount',  label: 'Stroke count',        icon: '✏' },
    { key: 'pathLength',   label: 'Total length',        icon: '〰' },
  ]

  return metrics.map(m => {
    const diff = Math.abs(refGeo[m.key] - cmpGeo[m.key])
    // score: 1 = perfect, 0 = very different (diff ≥ 0.35)
    const score = Math.max(0, 1 - diff / 0.35)
    return { ...m, refVal: refGeo[m.key], cmpVal: cmpGeo[m.key], score }
  })
}

// ── Overall score label ───────────────────────────────────────────────────────
export function scoreLabel(sim) {
  if (sim >= 0.92) return { text: 'Excellent',   cls: 'score-excellent' }
  if (sim >= 0.80) return { text: 'Good',         cls: 'score-good' }
  if (sim >= 0.65) return { text: 'Developing',   cls: 'score-fair' }
  return               { text: 'Keep practising', cls: 'score-low' }
}
