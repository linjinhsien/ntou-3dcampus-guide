// 全景衍生規格、素材驗證與發布閘門。
export const LEVELS = {
  thumb: { width: 512, maxBytes: 30_000, quality: 60 },
  '2k': { width: 2048, maxBytes: 450_000, quality: 80 },
  '4k': { width: 4096, maxBytes: 1_600_000, quality: 80 },
};
export const MAX_TOTAL_BYTES = 95_000_000;
const RIGHTS = ['source_url', 'source_sha256', 'year', 'device', 'rights_holder', 'license_scope'];
const PUBLISHABLE_MASKING = ['checked', 'not-required'];

export function validateManifest(manifest, spotIds, { release = false } = {}) {
  const errors = [];
  const fail = (pos, rule) => errors.push({ pos, rule });
  const items = manifest.items;
  const byPos = new Map(items.map((i) => [i.pos, i]));
  if (byPos.size !== items.length) fail(null, 'duplicate-pos');
  for (const pos of spotIds) if (!byPos.has(pos)) fail(pos, 'missing-item');
  let total = 0;
  for (const item of items) {
    for (const [level, spec] of Object.entries(LEVELS)) {
      const d = item.derivatives?.[level];
      if (!d) { fail(item.pos, `missing-${level}`); continue; }
      total += d.bytes;
      if (d.width !== d.height * 2) fail(item.pos, `ratio-${level}`);
      if (d.width !== spec.width) fail(item.pos, `width-${level}`);
      if (d.bytes > spec.maxBytes) fail(item.pos, `oversize-${level}`);
    }
    for (const field of release ? RIGHTS : ['source_url', 'source_sha256', 'year', 'device']) {
      if (!item[field]) fail(item.pos, `missing-${field}`);
    }
    if (release && !PUBLISHABLE_MASKING.includes(item.masking_status)) fail(item.pos, 'masking-unchecked');
  }
  if (total > MAX_TOTAL_BYTES) fail(null, 'total-oversize');
  return errors;
}

// 回傳可放進建置產出的 pos。localPreview 僅供本機或受存取控制的環境。
export function publishablePositions(manifest, gate, { localPreview = false } = {}) {
  if (localPreview) return manifest.items.map((i) => i.pos);
  if (gate['G0-1']?.status !== 'passed' || gate['G0-2']?.status !== 'passed') return [];
  return manifest.items.filter((i) => PUBLISHABLE_MASKING.includes(i.masking_status) && i.rights_holder && i.license_scope).map((i) => i.pos);
}
