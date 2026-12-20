// Both the dictionary import and the reader use the same sound + root.
// Do not use a Korean gloss as an identifier for a colour.
const variants: Record<string, string> = { 牀: '床', 為: '爲', 敎: '教', 强: '強', 眞: '真' };
export function malbitKey(sound: string, root: string) {
  const normalized = root.normalize('NFC');
  return sound + (variants[normalized] ?? normalized);
}
