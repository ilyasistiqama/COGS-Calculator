import type { Product } from './types'

/** Kotak cari baru muncul kalau produknya sudah sebanyak ini */
export const SEARCH_FROM = 6

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim()

/** Cari di nama produk dan nama bahannya. Semua kata harus cocok, urutan bebas. */
export function searchProducts(products: Product[], query: string): Product[] {
  const words = norm(query).split(' ').filter(Boolean)
  if (!words.length) return products
  return products.filter((p) => {
    const text = norm([p.name, ...p.ingredients.map((i) => i.name)].join(' '))
    return words.every((w) => text.includes(w))
  })
}
