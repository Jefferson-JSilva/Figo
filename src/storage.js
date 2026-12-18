let db;
export const items = [],
  packs = [];
export const id = () => crypto.randomUUID().replaceAll("-", "");
export function load() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("figo", 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore("library", { keyPath: "id" });
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      db = req.result;
      const all = db.transaction("library").objectStore("library").getAll();
      all.onerror = () => reject(all.error);
      all.onsuccess = () => {
        for (const r of all.result.sort((a, b) => b.date - a.date))
          (r.ids ? packs : items).push(r);
        resolve();
      };
    };
  });
}
export async function commit(records, remove) {
  const changes = records.map((r) => ({ ...r, date: Date.now() }));
  await new Promise((ok, no) => {
    const t = db.transaction("library", "readwrite"),
      s = t.objectStore("library");
    t.oncomplete = ok;
    t.onabort = () => no(t.error);
    changes.forEach((r) => s.put(r));
    if (remove) s.delete(remove.id);
  });
  for (const r of [...changes, ...(remove ? [remove] : [])]) {
    const list = r.ids ? packs : items,
      i = list.findIndex((x) => x.id === r.id);
    if (i >= 0) list.splice(i, 1);
    if (r !== remove) list.unshift(r);
    if (r.ids) window.Android?.forget(r.id);
  }
}
