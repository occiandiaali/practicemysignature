const DB_NAME = "signatory_db";
const DB_VERSION = 1; // bumped — adds 'reference' store
const SIG_STORE = "signatures";
const REF_STORE = "reference";

let db;

export function initDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = (e) => {
      const d = e.target.result;
      if (!d.objectStoreNames.contains(SIG_STORE)) {
        const s = d.createObjectStore(SIG_STORE, {
          keyPath: "id",
          autoIncrement: true,
        });
        s.createIndex("createdAt", "createdAt", { unique: false });
      }
      if (!d.objectStoreNames.contains(REF_STORE)) {
        d.createObjectStore(REF_STORE, { keyPath: "id" });
      }
    };

    req.onsuccess = (e) => {
      db = e.target.result;
      resolve(db);
    };
    req.onerror = () => reject(req.error);
  });
}

// ── Signatures ────────────────────────────────────────────────────────────────
export function saveSig(dataURL, geoFeatures = null, featureVector = null) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SIG_STORE, "readwrite");
    const store = tx.objectStore(SIG_STORE);
    const req = store.add({
      dataURL,
      geoFeatures,
      featureVector,
      createdAt: Date.now(),
    });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function getAllSigs() {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SIG_STORE, "readonly");
    const store = tx.objectStore(SIG_STORE);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result.reverse());
    req.onerror = () => reject(req.error);
  });
}

export function clearAll() {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SIG_STORE, "readwrite");
    const store = tx.objectStore(SIG_STORE);
    const req = store.clear();
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

// ── Reference signature ───────────────────────────────────────────────────────
export function saveReference(dataURL, geoFeatures, featureVector) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(REF_STORE, "readwrite");
    const store = tx.objectStore(REF_STORE);
    const req = store.put({
      id: "ref",
      dataURL,
      geoFeatures,
      featureVector,
      createdAt: Date.now(),
    });
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export function getReference() {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(REF_STORE, "readonly");
    const store = tx.objectStore(REF_STORE);
    const req = store.get("ref");
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export function clearReference() {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(REF_STORE, "readwrite");
    const store = tx.objectStore(REF_STORE);
    const req = store.delete("ref");
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}
