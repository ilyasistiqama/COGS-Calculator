import type { Ingredient, Labor, OtherCost, Product } from './types'

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

export const newIngredient = (): Ingredient => ({
  id: uid(),
  name: '',
  buyPrice: 0,
  buyQty: 0,
  unit: 'g',
  useQty: 0,
})

export const newCost = (perPcs = false): OtherCost => ({
  id: uid(),
  name: '',
  amount: 0,
  perPcs,
})

/** Upah untuk satu kali masak, dibulatkan ke rupiah */
export const laborAmount = (l: Labor) => Math.round((l.minutes / 60) * l.ratePerHour)

export const LABOR_NAME = 'Upah tenaga'

export const newLaborCost = (): OtherCost => ({
  ...newCost(),
  name: LABOR_NAME,
  labor: { minutes: 0, ratePerHour: 0 },
})

/** Ubah lama kerja atau upah per jam; nominalnya ikut dihitung ulang. */
export function setLabor(c: OtherCost, patch: Partial<Labor>): OtherCost {
  const labor = { minutes: 0, ratePerHour: 0, ...c.labor, ...patch }
  return { ...c, labor, amount: laborAmount(labor) }
}

/** Salinan produk untuk varian rasa/ukuran: semua id baru, isinya sama. */
export function duplicateProduct(p: Product): Product {
  return {
    ...p,
    id: uid(),
    name: `${p.name.trim() || 'Tanpa nama'} (salinan)`,
    ingredients: p.ingredients.map((i) => ({ ...i, id: uid() })),
    costs: p.costs.map((c) => ({ ...c, id: uid() })),
    updatedAt: Date.now(),
  }
}

export const newProduct = (): Product => ({
  id: uid(),
  name: '',
  ingredients: [newIngredient()],
  costs: [
    { id: uid(), name: 'Gas / listrik', amount: 0, perPcs: false },
    { id: uid(), name: 'Kemasan / mika', amount: 0, perPcs: true },
    newLaborCost(),
  ],
  yieldQty: 10,
  markupPct: 40,
  customPrice: null,
  updatedAt: Date.now(),
})

/** Contoh biar pengguna baru langsung lihat cara pakainya */
export const sampleProduct = (): Product => ({
  id: uid(),
  name: 'Bolu Pandan (contoh)',
  ingredients: [
    { id: uid(), name: 'Terigu', buyPrice: 14000, buyQty: 1000, unit: 'g', useQty: 250 },
    { id: uid(), name: 'Telur', buyPrice: 28000, buyQty: 16, unit: 'butir', useQty: 4 },
    { id: uid(), name: 'Gula pasir', buyPrice: 16000, buyQty: 1000, unit: 'g', useQty: 200 },
    { id: uid(), name: 'Mentega', buyPrice: 9000, buyQty: 200, unit: 'g', useQty: 100 },
  ],
  costs: [
    { id: uid(), name: 'Gas / listrik', amount: 3000, perPcs: false },
    { id: uid(), name: 'Kemasan / mika', amount: 1000, perPcs: true },
  ],
  yieldQty: 10,
  markupPct: 40,
  customPrice: null,
  updatedAt: Date.now(),
})
