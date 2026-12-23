// Groups instances into map squares, so that the parts behind the player are not drawn
export function squares(list, size) {
  const m = new Map(); for (const q of list) { const k = Math.floor(q.x / size) + ',' + Math.floor(q.z / size); if (m.has(k)) m.get(k).push(q); else m.set(k, [q]); }
  return [...m.values()];
}
