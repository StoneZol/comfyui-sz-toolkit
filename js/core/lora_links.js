// Pure reconciliation. No mutation of the workflow, catalog or preset objects.
export const pathKey = path => String(path || "").replaceAll("\\", "/");
const weights = row => [Number(row.strengthModel ?? row.strength ?? 1), Number(row.strengthClip ?? row.strength ?? 1)];

const indexes = new WeakMap();
export function indexModels(models) {
  if (!indexes.has(models)) {
    const paths = new Map(), hashes = new Map();
    for (const m of models) {
      paths.set(pathKey(m.filename), m);
      if (m.hash && !hashes.has(m.hash)) hashes.set(m.hash, m);
    }
    indexes.set(models, {paths, hashes});
  }
  return indexes.get(models);
}

export function resolveLink(link, index) {
  const match = index.paths.get(pathKey(link.lora));
  if (!link.hash || match?.hash === link.hash) return match;
  return index.hashes.get(link.hash) || (!match?.hash ? match : null);
}

export function reconcile(entries, requests) {
  const base = [], borrowed = [], managed = new Map();
  for (const row of entries) {
    const {szLink, ...plain} = row;
    if (!szLink || szLink.manual || szLink.path !== pathKey(row.lora)) {
      // A prompt pause must not turn a manual row into a borrowed disabled row.
      if (szLink?.manual && szLink.paused && szLink.path === pathKey(row.lora)) plain.enabled = true;
      base.push(plain);
    } else {
      managed.set(szLink.path, plain);
      if (szLink.original) borrowed.push(szLink);
    }
  }
  for (const {original, index} of borrowed.sort((a,b) => a.index - b.index)) {
    base.splice(index, 0, original);
  }

  const wanted = new Map();
  for (const {link, owner, enabled = true} of requests) {
    const key = pathKey(link.lora);
    if (!key) continue;
    const existing = wanted.get(key);
    if (!existing) {
      wanted.set(key, {link, owners:[owner], enabled});
      continue;
    }
    if (!existing.owners.includes(owner)) existing.owners.push(owner);
    // Keep the row in place, but the first enabled owner supplies the weights.
    if (!existing.enabled && enabled) {
      existing.link = link;
      existing.enabled = true;
    }
  }

  const tail = [], hidden = new Set();
  for (const [path, {link, owners, enabled}] of wanted) {
    const same = row => pathKey(row.lora) === path;
    const manual = base.find(row => same(row) && row.enabled !== false);
    if (manual) {
      manual.szLink = {path, owners, manual:true};
      if (!enabled) {
        manual.enabled = false;
        manual.szLink.paused = true;
      }
      continue;
    }
    const index = base.findIndex(same);
    const original = base[index];
    if (original) hidden.add(index);
    const [strengthModel, strengthClip] = weights(link);
    const szLink = {path, owners};
    if (original) Object.assign(szLink, {original, index});
    tail.push({...managed.get(path), lora:link.lora, enabled, strengthModel, strengthClip, szLink});
  }
  return [...base.filter((_,i) => !hidden.has(i)), ...tail];
}
