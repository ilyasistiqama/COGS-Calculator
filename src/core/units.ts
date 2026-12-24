// Konversi satuan yang sejenis (berat dengan berat, volume dengan volume). Fungsi murni.

type Kind = 'berat' | 'volume'

/** Nilai tiap satuan dalam satuan dasarnya (gram / mililiter). sdm & sdt = takaran sendok standar. */
const TABLE: Record<string, { kind: Kind; factor: number }> = {
  g: { kind: 'berat', factor: 1 },
  kg: { kind: 'berat', factor: 1000 },
  ml: { kind: 'volume', factor: 1 },
  liter: { kind: 'volume', factor: 1000 },
  sdm: { kind: 'volume', factor: 15 },
  sdt: { kind: 'volume', factor: 5 },
}

const find = (unit: string) => (Object.hasOwn(TABLE, unit) ? TABLE[unit] : undefined)

/** Ubah takaran antar satuan. null kalau satuannya tidak sejenis (misal g ke butir). */
export function convertQty(qty: number, from: string, to: string): number | null {
  if (from === to) return qty
  const a = find(from)
  const b = find(to)
  if (!a || !b || a.kind !== b.kind) return null
  return (qty * a.factor) / b.factor
}

/** Satuan lain yang bisa dikonversi ke satuan ini, termasuk dirinya sendiri. */
export function compatibleUnits(unit: string): string[] {
  const u = find(unit)
  return u ? Object.keys(TABLE).filter((k) => TABLE[k].kind === u.kind) : [unit]
}
