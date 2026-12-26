const DB_NAME = "threadform-studio";
const DB_VERSION = 2;

export const STORES = {
  meta: "meta",
  projects: "projects",
  variations: "variations",
  documents: "documents",
  assets: "assets",
  palettes: "palettes",
  moodboards: "moodboards",
  timelapse: "timelapse",
} as const;

type StoreName = (typeof STORES)[keyof typeof STORES];

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORES.meta)) {
        db.createObjectStore(STORES.meta);
      }
      if (!db.objectStoreNames.contains(STORES.projects)) {
        db.createObjectStore(STORES.projects, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORES.variations)) {
        const store = db.createObjectStore(STORES.variations, { keyPath: "id" });
        store.createIndex("projectId", "projectId", { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.documents)) {
        db.createObjectStore(STORES.documents, { keyPath: "variationId" });
      }
      if (!db.objectStoreNames.contains(STORES.assets)) {
        const store = db.createObjectStore(STORES.assets, { keyPath: "id" });
        store.createIndex("projectId", "projectId", { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.palettes)) {
        db.createObjectStore(STORES.palettes, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORES.moodboards)) {
        db.createObjectStore(STORES.moodboards, { keyPath: "projectId" });
      }
      if (!db.objectStoreNames.contains(STORES.timelapse)) {
        db.createObjectStore(STORES.timelapse, { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB failed to open."));
  });
}

async function withStore<T>(
  storeName: StoreName,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T | undefined> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const request = run(store);
    tx.oncomplete = () => {
      resolve(request ? request.result : undefined);
    };
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB transaction failed."));
  });
}

export async function idbGet<T>(storeName: StoreName, key: IDBValidKey): Promise<T | undefined> {
  return withStore<T>(storeName, "readonly", (store) => store.get(key));
}

export async function idbSet<T>(storeName: StoreName, value: T, key?: IDBValidKey): Promise<void> {
  await withStore(storeName, "readwrite", (store) => {
    if (key !== undefined) {
      store.put(value, key);
      return;
    }
    store.put(value);
  });
}

export async function idbDelete(storeName: StoreName, key: IDBValidKey): Promise<void> {
  await withStore(storeName, "readwrite", (store) => {
    store.delete(key);
  });
}

export async function idbGetAll<T>(storeName: StoreName): Promise<T[]> {
  const result = await withStore<T[]>(storeName, "readonly", (store) => store.getAll());
  return result ?? [];
}

export async function idbGetAllByIndex<T>(
  storeName: StoreName,
  indexName: string,
  value: IDBValidKey,
): Promise<T[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const request = tx.objectStore(storeName).index(indexName).getAll(value);
    request.onsuccess = () => resolve((request.result as T[]) ?? []);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB index query failed."));
  });
}
