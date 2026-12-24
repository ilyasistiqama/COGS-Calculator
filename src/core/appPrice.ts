// Harga jual di aplikasi pesan antar yang memotong komisi. Fungsi murni.
import { dropDust, roundUp } from './hpp'

export interface AppPrice {
  /** harga yang dipasang di aplikasi supaya untungnya tidak berkurang */
  price: number
  /** uang yang diterima per pcs setelah dipotong */
  received: number
  profit: number
  /** kalau harganya disamakan dengan harga biasa */
  samePrice: { received: number; profit: number }
}

/** null kalau potongan belum diisi, tidak masuk akal (100% ke atas), atau harga jual belum ada. */
export function appPrice(sellPrice: number, hppPerPcs: number, feePct: number): AppPrice | null {
  if (sellPrice <= 0 || hppPerPcs <= 0 || feePct <= 0 || feePct >= 100) return null
  const keep = 1 - feePct / 100
  const price = roundUp(sellPrice / keep)
  const received = price * keep
  return {
    price,
    received,
    profit: dropDust(received - hppPerPcs),
    samePrice: { received: sellPrice * keep, profit: dropDust(sellPrice * keep - hppPerPcs) },
  }
}
