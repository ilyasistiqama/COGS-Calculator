import { describe, expect, test } from 'vitest'
import { appPrice } from './appPrice'
import { laborAmount, newLaborCost, newProduct, sampleProduct, setLabor } from './factory'
import { calculate, getWarnings, ingredientCost, roundUp, roundedPriceOptions } from './hpp'
import { breakEvenPcs, pcsForTarget, simulateIngredientChange } from './simulate'
import { ing, prod } from './testKit'

describe('modal dan harga jual', () => {
  test('produk contoh: angka sesuai hitungan tangan', () => {
    // terigu 3.500 + telur 7.000 + gula 3.200 + mentega 4.500 = 18.200; + gas 3.000 = 21.200 / 10 + mika 1.000
    const r = calculate(sampleProduct())
    expect(r.ingredientsTotal).toBe(18200)
    expect(r.hppPerPcs).toBe(3120)
    expect(r.suggestedPrice).toBe(4500) // 3.120 × 1,4 = 4.368
    expect(r.profitPerPcs).toBe(1380)
    expect(r.batchTotal).toBe(31200)
    expect(r.profitPerBatch).toBe(13800)
  })

  test('harga manual: untung dihitung balik, rugi ketahuan', () => {
    const r = calculate(prod({ ingredients: [ing({ buyPrice: 10000, useQty: 1000 })], customPrice: 900 }))
    expect(r).toMatchObject({ hppPerPcs: 1000, sellPrice: 900, profitPerPcs: -100, isLoss: true, isCustomPrice: true })
  })

  test('jual pas modal adalah impas, bukan rugi karena galat desimal', () => {
    // 100 pcs seharga modalnya sendiri; pembagian dan perkaliannya tidak pas di komputer
    for (let buyPrice = 1000; buyPrice <= 40000; buyPrice += 300)
      for (const yieldQty of [3, 7, 9, 11, 13]) {
        const p = prod({ ingredients: [ing({ buyPrice, useQty: 330 })], yieldQty, costs: [{ id: 'm', name: 'Mika', amount: 700.1, perPcs: true }] })
        const { hppPerPcs } = calculate(p)
        const even = { ...p, customPrice: Number(hppPerPcs.toFixed(9)) }
        expect(calculate(even), `${buyPrice}/${yieldQty}`).toMatchObject({ isLoss: false, profitPerPcs: 0 })
        expect(simulateIngredientChange(even, 0).isLoss).toBe(false)
        expect(pcsForTarget(even, 100000)).toBeNull()
      }
  })

  test('rugi kecil tetap rugi', () => {
    const r = calculate(prod({ ingredients: [ing({ buyPrice: 10000, useQty: 1000 })], customPrice: 999 }))
    expect(r).toMatchObject({ profitPerPcs: -1, isLoss: true })
  })

  test('jumlah hasil 0: tidak ada harga, ada peringatan', () => {
    const p = prod({ yieldQty: 0 })
    expect(calculate(p)).toMatchObject({ hppPerPcs: 0, sellPrice: 0 })
    expect(getWarnings(p).map((w) => w.target)).toContain('yield')
  })

  test('isi kemasan 0 tidak membagi dengan nol', () => expect(ingredientCost(ing({ buyQty: 0 }))).toBe(0))

  test('pembulatan ke atas ke Rp500', () => {
    expect([0, 1, 500, 501, 4368].map((n) => roundUp(n))).toEqual([0, 500, 500, 1000, 4500])
  })

  test('harga yang sudah pas tidak naik satu tingkat karena galat desimal', () => {
    for (let hpp = 100; hpp <= 60000; hpp += 100)
      for (const m of [10, 15, 20, 25, 30, 40, 50, 60, 70, 100]) {
        const p = prod({ ingredients: [ing({ buyPrice: hpp, buyQty: 1, useQty: 1 })], yieldQty: 1, markupPct: m })
        // hitungan bilangan bulat, bebas galat
        expect(calculate(p).suggestedPrice, `${hpp} + ${m}%`).toBe(Math.ceil((hpp * (100 + m)) / 50000) * 500)
      }
  })

  test('pilihan harga bulat: di bawah dan di atas target, tidak pernah rugi', () => {
    expect(roundedPriceOptions(1430, 40).map((o) => o.price)).toEqual([2000, 2500])
    expect(roundedPriceOptions(25000, 10).map((o) => o.price)).toEqual([27500])
    expect(roundedPriceOptions(1100, 10).map((o) => o.price)).toEqual([1500])
    expect(roundedPriceOptions(0, 40)).toEqual([])
  })
})

describe('upah tenaga', () => {
  test('90 menit × Rp20.000 per jam = Rp30.000 sekali masak', () => {
    const cost = setLabor(setLabor(newLaborCost(), { minutes: 90 }), { ratePerHour: 20000 })
    expect(cost.amount).toBe(30000)
    expect(cost.labor).toEqual({ minutes: 90, ratePerHour: 20000 })
    const before = calculate(prod()).hppPerPcs
    expect(calculate(prod({ costs: [cost] })).hppPerPcs).toBe(before + 3000)
  })
  test('dibulatkan ke rupiah', () => expect(laborAmount({ minutes: 50, ratePerHour: 10000 })).toBe(8333))
  test('produk baru langsung punya baris upah', () => expect(newProduct().costs.some((c) => c.labor)).toBe(true))
})

describe('harga di aplikasi pesan antar', () => {
  test('potongan 20%: 10.000 dipasang 12.500, yang diterima tetap 10.000', () => {
    const r = appPrice(10000, 7000, 20)!
    expect(r.price).toBe(12500)
    expect(r.received).toBeCloseTo(10000)
    expect(r.profit).toBeCloseTo(3000)
    expect(r.samePrice.profit).toBeCloseTo(1000)
  })
  test('yang diterima tidak pernah kurang dari harga biasa, dan naiknya tidak berlebihan', () => {
    for (let sell = 500; sell <= 50000; sell += 500)
      for (let fee = 1; fee <= 60; fee++) {
        const r = appPrice(sell, 1, fee)!
        expect(r.received).toBeGreaterThanOrEqual(sell - 1e-6)
        expect((r.price - 500) * (1 - fee / 100)).toBeLessThan(sell)
      }
  })
  test.each([0, -5, 100, 150])('potongan %s%% diabaikan', (fee) => expect(appPrice(10000, 7000, fee)).toBeNull())
  test('harga jual belum ada', () => expect(appPrice(0, 0, 20)).toBeNull())
})

describe('simulasi', () => {
  test('bahan naik 20%, harga jual tetap', () => {
    const s = simulateIngredientChange(sampleProduct(), 20)
    expect(s.hppPerPcs).toBeCloseTo(3484)
    expect(s.profitPerPcs).toBeCloseTo(1016)
  })
  test('balik modal dan target untung', () => {
    expect(breakEvenPcs(sampleProduct())).toBe(7) // 31.200 / 4.500
    expect(breakEvenPcs({ ...sampleProduct(), customPrice: 1000 })).toBeNull()
    expect(pcsForTarget(sampleProduct(), 138000)).toEqual({ pcs: 100, batches: 10 })
    expect(pcsForTarget({ ...sampleProduct(), customPrice: 1000 }, 138000)).toBeNull()
  })
})
