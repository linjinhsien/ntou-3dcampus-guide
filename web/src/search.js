// NFKC 正規化同時處理全形／半形；忽略大小寫與空白。
export const normalize = (text) => (text ?? '').normalize('NFKC').toLowerCase().replace(/\s+/g, '');

export function searchSpots(features, query) {
  const q = normalize(query);
  if (!q) return [];
  return features.filter(({ properties: p }) => [p.name_zh, p.name_en, ...p.aliases].some((t) => normalize(t).includes(q)));
}
