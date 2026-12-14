export type InspectionEntry = {
  id: string;
  kind: "evidence" | "defect" | "extra" | "mismatch";
  itemId: string;
  text: string;
  files: File[];
};

export type InspectionDraft = {
  checked: string[];
  entries: InspectionEntry[];
};

export const emptyInspectionDraft: InspectionDraft = { checked: [], entries: [] };

async function withDraftStore<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("avito-inspection", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("drafts");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction("drafts", mode);
      const request = action(transaction.objectStore("drafts"));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
      transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export function readInspectionDraft(key: string) {
  return withDraftStore<InspectionDraft | undefined>("readonly", (store) => store.get(key));
}

export function saveInspectionDraft(key: string, draft: InspectionDraft) {
  return withDraftStore("readwrite", (store) => store.put(draft, key));
}

export function clearInspectionDrafts() {
  return withDraftStore("readwrite", (store) => store.clear());
}
