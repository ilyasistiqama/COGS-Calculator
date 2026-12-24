import { describe, expect, test } from 'vitest'
import { duplicateProduct } from './factory'
import { computeOrder } from './order'
import { searchProducts } from './search'
import { orderText, priceListText } from './share'
import { ing, prod } from './testKit'

const a = prod({ id: 'a', name: 'A', ingredients: [ing({ buyPrice: 10000, useQty: 600 })] })
const b = prod({ id: 'b', name: 'B', ingredients: [ing({ buyPrice: 20000, useQty: 600 })] })
const line = (productId: string, qty = 10) => ({ productId, qty })

describe('pesanan', () => {
  test('masak dibulatkan ke atas, belanja per kemasan utuh', () => {
    const r = computeOrder([line('a', 25)], [a])
    expect(r.lines[0]).toMatchObject({ batches: 3, leftover: 5, cost: 18000 })
    expect(r.shopping[0]).toMatchObject({ need: 1800, packs: 2, cost: 20000, mixedPrice: false })
  })

  test('harga bahan berbeda: total belanja sama apa pun urutan pesanannya', () => {
    const one = computeOrder([line('a'), line('b')], [a, b])
    const two = computeOrder([line('b'), line('a')], [a, b])
    expect(one.shoppingTotal).toBe(40000) // 2 kemasan, dipakai harga tertinggi
    expect(two.shoppingTotal).toBe(40000)
    expect(one.shopping[0].mixedPrice).toBe(true)
  })

  test('1 kg dan 1000 g digabung jadi satu baris belanja', () => {
    const kg = prod({ id: 'k', ingredients: [ing({ buyQty: 1, unit: 'kg', useQty: 600, useUnit: 'g' })] })
    const g = prod({ id: 'g', ingredients: [ing({ useQty: 600 })] })
    for (const order of [[line('k'), line('g')], [line('g'), line('k')]]) {
      const r = computeOrder(order, [kg, g])
      expect(r.shopping).toHaveLength(1)
      expect(r.shopping[0]).toMatchObject({ packs: 2, cost: 28000 })
    }
  })

  test('jumlah hasil 0: dilewati dan dilaporkan, bukan jadi rugi palsu', () => {
    const empty = prod({ id: 'x', yieldQty: 0 })
    const r = computeOrder([line('x', 5), line('a')], [empty, a])
    expect(r.skipped.map((p) => p.id)).toEqual(['x'])
    expect(r.lines).toHaveLength(1)
    expect(computeOrder([line('x', 5)], [empty])).toMatchObject({ cost: 0, profit: 0, shoppingTotal: 0 })
  })

  test('produk yang sudah dihapus diabaikan', () => expect(computeOrder([line('hilang')], [a]).lines).toEqual([]))

  test('biaya per pcs mengikuti jumlah pesanan', () => {
    const p = prod({ id: 'c', costs: [{ id: 'm', name: 'Mika', amount: 1000, perPcs: true }] })
    expect(computeOrder([line('c', 7)], [p]).supplies).toEqual([{ name: 'Mika', qty: 7, cost: 7000 }])
  })
})

describe('teks untuk dikirim', () => {
  test('daftar harga tidak memuat modal, produk tanpa nama, atau harga Rp 0', () => {
    const text = priceListText([a, prod({ name: '' }), prod({ name: 'Kosong', yieldQty: 0 })])
    expect(text).toContain('• A — *Rp')
    expect(text).not.toMatch(/Kosong|Modal/)
  })
  test('pesanan yang rugi ditulis rugi, sama seperti di layar', () => {
    const text = orderText(computeOrder([line('a')], [{ ...a, customPrice: 100 }]))
    expect(text).toContain('Rugi: *Rp 5.000*')
    expect(text).not.toContain('Untung')
  })
  test('ringkasan pesanan', () => expect(orderText(computeOrder([line('a')], [a]))).toContain('Terigu: 600 g → beli 1 × 1.000 g'))
})

describe('duplikat dan cari', () => {
  test('salinan punya id baru semua dan tidak berbagi isi dengan aslinya', () => {
    const src = prod({ costs: [{ id: 'm', name: 'Mika', amount: 1000, perPcs: true }] })
    const copy = duplicateProduct(src)
    expect(copy.name).toBe('Bolu (salinan)')
    expect([copy.id, copy.ingredients[0].id, copy.costs[0].id]).not.toEqual(expect.arrayContaining(['p', 'i', 'm']))
    copy.ingredients[0].name = 'Tepung'
    expect(src.ingredients[0].name).toBe('Terigu')
  })
  test('cari lewat nama produk atau bahan', () => {
    const list = [prod({ id: '1', name: 'Bolu Pandan' }), prod({ id: '2', name: 'Risol', ingredients: [ing({ name: 'Mayones' })] })]
    const ids = (q: string) => searchProducts(list, q).map((p) => p.id)
    expect(ids('  PANDAN bolu ')).toEqual(['1'])
    expect(ids('mayo')).toEqual(['2'])
    expect(ids('')).toEqual(['1', '2'])
    expect(ids('zzz')).toEqual([])
  })
})
