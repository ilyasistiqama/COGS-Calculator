// Pembantu tes: data contoh dan penyimpanan tiruan.
import type { Ingredient, Product } from './types'
import type { KeyValueStorage } from './storage'

export const ing = (x: Partial<Ingredient> = {}): Ingredient => ({
  id: 'i',
  name: 'Terigu',
  buyPrice: 14000,
  buyQty: 1000,
  unit: 'g',
  useQty: 250,
  ...x,
})

export const prod = (x: Partial<Product> = {}): Product => ({
  id: 'p',
  name: 'Bolu',
  ingredients: [ing()],
  costs: [],
  yieldQty: 10,
  markupPct: 40,
  customPrice: null,
  updatedAt: 1,
  ...x,
})

export function fakeStorage(init: Record<string, string> = {}) {
  const data = new Map(Object.entries(init))
  const mode = { read: true, write: true }
  const storage: KeyValueStorage = {
    async getItem(k) {
      if (!mode.read) throw new Error('blocked')
      return data.get(k) ?? null
    },
    async setItem(k, v) {
      if (!mode.write) throw new Error('QuotaExceededError')
      data.set(k, v)
    },
  }
  return { storage, data, mode }
}
