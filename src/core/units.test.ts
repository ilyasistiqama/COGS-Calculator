import { describe, expect, test } from 'vitest'
import { editableQty, parseMoney, parseQty, pct, qty, rupiah } from './format'
import { calculate, getWarnings, ingredientCost } from './hpp'
import { detachEdited, detachPantryItem, linkIngredient, pantryMap, resolveIngredient } from './pantry'
import { compatibleUnits, convertQty } from './units'
import { ing, prod } from './testKit'

describe('membaca angka yang diketik', () => {
  test.each([
    ['0.500', 0.5],
    ['0.125', 0.125],
    ['0,5', 0.5],
    ['0.25', 0.25],
    ['1.5', 1.5],
    ['1.000', 1000],
    ['12.500', 12500],
    ['1.000.000', 1000000],
    ['1.000,5', 1000.5],
    ['', 0],
    ['abc', 0],
    ['1.2.3', 0],
  ])('%s → %s', (text, want) => expect(parseQty(text)).toBe(want))

  test('angka yang ditampilkan untuk diedit terbaca sama lagi', () => {
    for (const n of [0.125, 0.5, 1, 1.5, 250, 1000, 1234.5]) expect(parseQty(editableQty(n))).toBe(n)
  })
  test('uang dan takaran kecil', () => {
    expect(parseMoney('Rp 14.000')).toBe(14000)
    expect(qty(0.125)).toBe('0,125')
  })
})

describe('menampilkan angka', () => {
  test('tidak pernah minus nol', () => {
    expect([rupiah(-0.3), rupiah(0), rupiah(NaN), rupiah(-1400), pct(-0.2)]).toEqual(['Rp 0', 'Rp 0', 'Rp 0', 'Rp -1.400', '0%'])
  })
})

describe('konversi satuan', () => {
  test('sejenis bisa, beda jenis tidak', () => {
    expect(convertQty(250, 'g', 'kg')).toBe(0.25)
    expect(convertQty(1.5, 'liter', 'ml')).toBe(1500)
    expect(convertQty(2, 'sdm', 'ml')).toBe(30)
    expect(convertQty(3, 'butir', 'butir')).toBe(3)
    expect(convertQty(1, 'g', 'ml')).toBeNull()
    expect(convertQty(1, 'g', 'constructor')).toBeNull()
    expect(compatibleUnits('kg')).toEqual(['g', 'kg'])
    expect(compatibleUnits('papan')).toEqual(['papan'])
  })
  test('beli 1 kg pakai 250 g = beli 1000 g pakai 250 g', () => {
    const kg = ing({ buyQty: 1, unit: 'kg', useQty: 250, useUnit: 'g' })
    expect(ingredientCost(kg)).toBe(3500)
    expect(getWarnings(prod({ ingredients: [kg] }))).toEqual([])
  })
  test('lupa ganti satuan (250 kg) tetap diperingatkan', () => {
    const w = getWarnings(prod({ ingredients: [ing({ buyQty: 1, unit: 'kg' })] }))
    expect(w).toHaveLength(1)
  })
})

describe('harga tersimpan yang satuannya diubah', () => {
  const item = { id: 'k', name: 'Terigu', buyPrice: 14000, buyQty: 1, unit: 'kg', updatedAt: 1 }
  const linked = ing({ pantryId: 'k' }) // diisi 250 saat satuannya masih g

  test('250 g tidak berubah jadi 250 kg', () => {
    const r = resolveIngredient(linked, pantryMap([item]))
    expect(r).toMatchObject({ unit: 'kg', useUnit: 'g', useQty: 250 })
    expect(ingredientCost(r)).toBe(3500)
  })
  test('menghapus harga tersimpan tidak mengubah biaya produk', () => {
    const [p] = detachPantryItem([prod({ ingredients: [linked] })], item)
    expect(p.ingredients[0].pantryId).toBeNull()
    expect(calculate(p).ingredientsTotal).toBe(3500)
  })
  test('memakai harga tersimpan dari produk: harganya ikut dan tidak langsung dilepas lagi', () => {
    const own = ing({ name: 'terigu', buyPrice: 13000 }) // beda huruf dan beda harga
    const used = linkIngredient(own, item)
    expect(used).toMatchObject({ pantryId: 'k', name: 'Terigu', buyPrice: 14000, unit: 'kg', useUnit: 'g', useQty: 250 })
    expect(detachEdited(prod({ ingredients: [used] }), pantryMap([item])).detached).toEqual([])
  })
  test('satuan yang tidak sejenis tidak meninggalkan satuan takaran lama', () => {
    expect(resolveIngredient(linked, pantryMap([{ ...item, unit: 'bungkus' }])).useUnit).toBeNull()
  })
})
