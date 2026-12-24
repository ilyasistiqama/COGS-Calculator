import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { createAutosaver } from './autosave'
import { BackupError, createBackup, mergeById, parseBackup, backupFileName } from './backup'
import { KEYS, clearDamaged, keepDamaged, loadDamaged, loadOrder, loadProducts, loadSettings, saveJson } from './storage'
import { fakeStorage, ing, prod } from './testKit'

describe('membaca penyimpanan', () => {
  test('kosong, bagus, rusak, dan diblokir dibedakan', async () => {
    const { storage, data, mode } = fakeStorage()
    expect(await loadProducts(storage)).toEqual({ status: 'empty' })
    await saveJson(storage, KEYS.products, [prod()])
    expect(await loadProducts(storage)).toMatchObject({ status: 'ok', data: [{ id: 'p', name: 'Bolu' }] })
    for (const raw of ['[{"id":"p","na', '{"a":1}', '[null]', '"teks"']) {
      data.set(KEYS.products, raw)
      expect(await loadProducts(storage)).toEqual({ status: 'corrupt', raw })
    }
    mode.read = false
    expect(await loadProducts(storage)).toEqual({ status: 'blocked' })
  })

  test('daftar kosong itu sah (pengguna menghapus semua produk)', async () => {
    const { storage } = fakeStorage({ [KEYS.products]: '[]' })
    expect(await loadProducts(storage)).toEqual({ status: 'ok', data: [] })
  })

  test('data dari versi lama tetap terbaca, isian yang hilang dilengkapi', async () => {
    const { storage } = fakeStorage({
      [KEYS.products]: JSON.stringify([{ id: 'x', name: 'Lama', ingredients: [{ id: 'i', name: 'Gula', buyPrice: 16000, buyQty: 1000, unit: 'g', useQty: 200 }] }]),
      [KEYS.order]: '[{"productId":"x","qty":3}]',
      [KEYS.settings]: '{"appFeePct":250}',
    })
    const r = await loadProducts(storage)
    expect(r).toMatchObject({ status: 'ok', data: [{ costs: [], customPrice: null, ingredients: [{ useQty: 200, useUnit: null }] }] })
    expect(await loadOrder(storage)).toMatchObject({ data: [{ productId: 'x', qty: 3 }] })
    expect(await loadSettings(storage)).toMatchObject({ data: { appFeePct: 0 } })
  })
})

describe('gagal simpan dan data rusak', () => {
  test('penyimpanan penuh dilaporkan', async () => {
    const { storage, mode } = fakeStorage()
    expect(await saveJson(storage, 'k', 1)).toBe(true)
    mode.write = false
    expect(await saveJson(storage, 'k', 2)).toBe(false)
  })
  test('salinan data rusak ditambahkan, bukan menimpa yang lama', async () => {
    const { storage, mode } = fakeStorage()
    const item = (raw: string) => ({ key: KEYS.products, at: 1, raw })
    expect(await keepDamaged(storage, [item('satu')])).toBe(true)
    expect(await keepDamaged(storage, [item('dua')])).toBe(true)
    expect((await loadDamaged(storage)).map((d) => d.raw)).toEqual(['satu', 'dua'])
    mode.write = false
    expect(await keepDamaged(storage, [item('tiga')])).toBe(false)
    mode.write = true
    await clearDamaged(storage)
    expect(await loadDamaged(storage)).toEqual([])
  })
})

describe('simpan otomatis', () => {
  beforeEach(() => void vi.useFakeTimers())
  afterEach(() => void vi.useRealTimers())

  test('beberapa ketikan ditulis sekali, dengan nilai terakhir', async () => {
    const save = vi.fn<(v: number) => Promise<boolean>>(async () => true)
    const s = createAutosaver(save, () => {})
    s.push(1)
    s.push(2)
    await vi.advanceTimersByTimeAsync(299)
    expect(save).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(save.mock.calls).toEqual([[2]])
  })
  test('cancel membuang yang masih menunggu', async () => {
    const save = vi.fn<(v: number) => Promise<boolean>>(async () => true)
    const s = createAutosaver(save, () => {})
    s.push(1)
    s.cancel()
    s.flush()
    await vi.advanceTimersByTimeAsync(1000)
    expect(save).not.toHaveBeenCalled()
  })
  test('flush menulis saat itu juga, dan hanya sekali', async () => {
    const save = vi.fn<(v: number) => Promise<boolean>>(async () => false)
    const results: boolean[] = []
    const s = createAutosaver(save, (ok) => results.push(ok))
    s.flush()
    s.push(7)
    s.flush()
    expect(save.mock.calls).toEqual([[7]])
    await vi.advanceTimersByTimeAsync(1000)
    expect(save).toHaveBeenCalledTimes(1)
    expect(results).toEqual([false])
  })
})

describe('backup', () => {
  test('nama file memakai tanggal di HP, bukan UTC', () => {
    // jam 02.00 dini hari di zona waktu mana pun tetap tanggal hari itu
    expect(backupFileName(new Date(2026, 10, 14, 2, 0))).toBe('backup-hpp-2026-11-14.json')
    expect(backupFileName(new Date(2026, 0, 5, 23, 59))).toBe('backup-hpp-2026-01-05.json')
  })
  test('bolak-balik tanpa kehilangan isian baru', () => {
    const p = prod({
      ingredients: [ing({ buyQty: 1, unit: 'kg', useUnit: 'g', pantryId: null })],
      costs: [{ id: 'l', name: 'Upah tenaga', amount: 30000, perPcs: false, labor: { minutes: 90, ratePerHour: 20000 } }],
    })
    const d = parseBackup(createBackup([p], [], { appFeePct: 20 }))
    expect(d).toEqual({ products: [p], pantry: [], settings: { appFeePct: 20 } })
  })
  test('backup lama (v1, tanpa harga bahan & pengaturan) tetap diterima', () => {
    const d = parseBackup(JSON.stringify({ app: 'kalkulator-hpp', version: 1, products: [prod()] }))
    expect(d).toMatchObject({ pantry: [], settings: { appFeePct: 0 } })
  })
  test('file lain dan versi lebih baru ditolak', () => {
    for (const t of ['bukan json', '{}', '{"app":"lain","products":[]}', '{"app":"kalkulator-hpp","version":99,"products":[]}'])
      expect(() => parseBackup(t)).toThrow(BackupError)
  })
  test('gabung: id sama diganti, yang lain tetap', () => {
    const r = mergeById([prod({ id: 'a' }), prod({ id: 'b' })], [prod({ id: 'b', name: 'Baru' }), prod({ id: 'c' })])
    expect(r).toMatchObject({ added: 1, replaced: 1 })
    expect(r.merged).toHaveLength(3)
  })
})
