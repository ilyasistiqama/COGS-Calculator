// Hook data utama: produk, harga bahan tersimpan, draf pesanan. Tidak menyentuh DOM.
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { OrderLine, PantryItem, Product, Settings } from './types'
import { createAutosaver, type Autosaver } from './autosave'
import { duplicateProduct, newProduct, sampleProduct } from './factory'
import { createBackup, mergeById, parseBackup } from './backup'
import { detachEdited, detachPantryItem, newPantryItem, pantryFromIngredient, pantryMap, resolveProduct } from './pantry'
import {
  KEYS,
  clearDamaged,
  keepDamaged,
  loadDamaged,
  loadLastBackup,
  loadOrder,
  loadPantry,
  loadProducts,
  loadSettings,
  saveJson,
  saveLastBackup,
  type DamagedData,
  type KeyValueStorage,
  type Loaded,
} from './storage'

export interface ImportResult {
  added: number
  replaced: number
  pantryAdded: number
}

type SaveKey = 'products' | 'pantry' | 'order' | 'settings'

export function useProducts(storage: KeyValueStorage) {
  const [rawProducts, setProducts] = useState<Product[]>([])
  const [pantry, setPantry] = useState<PantryItem[]>([])
  const [order, setOrder] = useState<OrderLine[]>([])
  const [settings, setSettings] = useState<Settings>({ appFeePct: 0 })
  const [loaded, setLoaded] = useState(false)
  const [lastBackupAt, setLastBackupAt] = useState<number | null>(null)
  const [failed, setFailed] = useState<Partial<Record<SaveKey, boolean>>>({})
  const [damaged, setDamaged] = useState<DamagedData[]>([])
  const [damagedKept, setDamagedKept] = useState(true)
  /** Bagian yang tidak boleh ditulis karena isi lamanya rusak dan belum berhasil disalin */
  const [locked] = useState(() => new Set<SaveKey>())

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const [prod, pan, ord, conf, last, old] = await Promise.all([
        loadProducts(storage),
        loadPantry(storage),
        loadOrder(storage),
        loadSettings(storage),
        loadLastBackup(storage),
        loadDamaged(storage),
      ])
      if (cancelled) return
      const found: { name: SaveKey; item: DamagedData }[] = []
      const results = { products: prod, pantry: pan, order: ord, settings: conf }
      for (const name of Object.keys(results) as SaveKey[]) {
        const r = results[name]
        if (r.status === 'corrupt') found.push({ name, item: { key: KEYS[name], at: Date.now(), raw: r.raw } })
      }
      if (found.length) {
        const items = found.map((f) => f.item)
        const kept = await keepDamaged(storage, items)
        if (cancelled) return
        if (!kept) found.forEach((f) => locked.add(f.name))
        setDamagedKept(kept)
        setDamaged([...old, ...items])
      } else {
        setDamaged(old)
      }

      // produk contoh hanya untuk pengguna baru, bukan pengganti data yang rusak
      setProducts(prod.status === 'ok' ? prod.data : prod.status === 'corrupt' ? [] : [sampleProduct()])
      if (pan.status === 'ok') setPantry(pan.data)
      if (ord.status === 'ok') setOrder(ord.data)
      if (conf.status === 'ok') setSettings(conf.data)
      setLastBackupAt(last)
      setLoaded(true)
    })()
    return () => {
      cancelled = true
    }
  }, [storage, locked])

  const savers = useMemo(() => {
    const saver = <T>(name: SaveKey) =>
      createAutosaver<T>(
        async (v) => !locked.has(name) && saveJson(storage, KEYS[name], v),
        (ok) => setFailed((f) => (!!f[name] === !ok ? f : { ...f, [name]: !ok })),
      )
    return {
      products: saver<Product[]>('products'),
      pantry: saver<PantryItem[]>('pantry'),
      order: saver<OrderLine[]>('order'),
      settings: saver<Settings>('settings'),
    }
  }, [storage, locked])

  /** Isi yang datang dari tab lain sudah tersimpan: jangan ditulis balik */
  const [followed] = useState(() => new WeakSet<object>())
  const sync = useCallback(
    <T extends object>(saver: Autosaver<T>, value: T) => (followed.has(value) ? saver.cancel() : saver.push(value)),
    [followed],
  )

  // Tab lain memakai penyimpanan yang sama. Tanpa diikuti, tab yang lebih lama terbuka menimpa
  // perubahan itu dengan datanya sendiri begitu ada satu isian yang diubah.
  useEffect(() => {
    if (!loaded) return
    const follow = async <T extends object>(name: SaveKey, load: Promise<Loaded<T>>, set: (v: T) => void) => {
      const r = await load
      if (r.status !== 'ok' || locked.has(name)) return
      followed.add(r.data)
      set(r.data)
    }
    return storage.subscribe?.((key) => {
      if (key === KEYS.products) void follow('products', loadProducts(storage), setProducts)
      else if (key === KEYS.pantry) void follow('pantry', loadPantry(storage), setPantry)
      else if (key === KEYS.order) void follow('order', loadOrder(storage), setOrder)
      else if (key === KEYS.settings) void follow('settings', loadSettings(storage), setSettings)
      else if (key === KEYS.lastBackup) void loadLastBackup(storage).then(setLastBackupAt)
    })
  }, [storage, loaded, locked, followed])

  useEffect(() => {
    if (loaded) sync(savers.products, rawProducts)
  }, [rawProducts, loaded, savers, sync])
  useEffect(() => {
    if (loaded) sync(savers.pantry, pantry)
  }, [pantry, loaded, savers, sync])
  useEffect(() => {
    if (loaded) sync(savers.order, order)
  }, [order, loaded, savers, sync])
  useEffect(() => {
    if (loaded) sync(savers.settings, settings)
  }, [settings, loaded, savers, sync])

  /** Tulis sekarang juga perubahan yang masih menunggu (dipanggil saat halaman ditutup) */
  const flush = useCallback(() => Object.values(savers).forEach((s) => s.flush()), [savers])

  const dismissDamaged = useCallback(() => {
    void clearDamaged(storage)
    setDamaged([])
  }, [storage])

  const map = useMemo(() => pantryMap(pantry), [pantry])

  /** Produk dengan harga bahan tersimpan sudah diterapkan — pakai ini untuk tampilan & perhitungan */
  const products = useMemo(() => rawProducts.map((p) => resolveProduct(p, map)), [rawProducts, map])

  /* ---------- Produk ---------- */

  const add = useCallback(() => {
    const p = newProduct()
    setProducts((ps) => [p, ...ps])
    return p.id
  }, [])

  /**
   * Simpan perubahan produk. Bahan yang memakai harga tersimpan tapi angkanya diubah di sini
   * otomatis jadi "harga sendiri" — produk lain tidak ikut berubah.
   * Mengembalikan nama bahan yang barusan dilepas (untuk notifikasi).
   */
  const update = useCallback(
    (p: Product): string[] => {
      const { product, detached } = detachEdited(p, map)
      setProducts((ps) => ps.map((x) => (x.id === product.id ? { ...product, updatedAt: Date.now() } : x)))
      return detached
    },
    [map],
  )

  /** Salin produk (untuk varian), ditaruh tepat di atas aslinya. Mengembalikan id salinannya. */
  const duplicate = useCallback(
    (id: string): string | null => {
      const source = products.find((x) => x.id === id)
      if (!source) return null
      const copy = duplicateProduct(source)
      setProducts((ps) => ps.flatMap((x) => (x.id === id ? [copy, x] : [x])))
      return copy.id
    },
    [products],
  )

  const setAppFeePct = useCallback((appFeePct: number) => setSettings((s) => ({ ...s, appFeePct })), [])

  const remove = useCallback((id: string) => {
    setProducts((ps) => ps.filter((x) => x.id !== id))
    setOrder((o) => o.filter((l) => l.productId !== id))
  }, [])

  /* ---------- Harga bahan tersimpan ---------- */

  const addPantryItem = useCallback(() => {
    const item = newPantryItem()
    setPantry((pan) => [item, ...pan])
    return item.id
  }, [])

  /** Ubah harga tersimpan — semua produk yang memakainya ikut terhitung ulang. */
  const updatePantryItem = useCallback((item: PantryItem) => {
    setPantry((pan) => pan.map((x) => (x.id === item.id ? { ...item, updatedAt: Date.now() } : x)))
  }, [])

  /** Hapus harga tersimpan — produk yang memakainya tetap punya bahannya (jadi harga sendiri). */
  const removePantryItem = useCallback(
    (id: string) => {
      const item = pantry.find((x) => x.id === id)
      if (!item) return
      setProducts((ps) => detachPantryItem(ps, item))
      setPantry((pan) => pan.filter((x) => x.id !== id))
    },
    [pantry],
  )

  /** Simpan harga bahan di sebuah produk sebagai harga tersimpan & pakai di produk itu. */
  const saveIngredientToPantry = useCallback(
    (productId: string, ingredientId: string) => {
      const ing = products.find((x) => x.id === productId)?.ingredients.find((i) => i.id === ingredientId)
      if (!ing) return
      const item = pantryFromIngredient(ing)
      setPantry((pan) => [item, ...pan])
      setProducts((ps) =>
        ps.map((x) =>
          x.id === productId
            ? { ...x, ingredients: x.ingredients.map((i) => (i.id === ingredientId ? { ...i, pantryId: item.id } : i)) }
            : x,
        ),
      )
    },
    [products],
  )

  /* ---------- Pesanan ---------- */

  const setOrderQty = useCallback((productId: string, qty: number) => {
    setOrder((o) => {
      if (qty <= 0) return o.filter((l) => l.productId !== productId)
      return o.some((l) => l.productId === productId)
        ? o.map((l) => (l.productId === productId ? { ...l, qty } : l))
        : [...o, { productId, qty }]
    })
  }, [])

  const clearOrder = useCallback(() => setOrder([]), [])

  /* ---------- Backup ---------- */

  /** Isi file backup (JSON). Panggil markBackedUp() setelah file benar-benar tersimpan/terkirim. */
  const exportBackup = useCallback(() => createBackup(rawProducts, pantry, settings), [rawProducts, pantry, settings])

  const markBackedUp = useCallback(() => {
    const now = Date.now()
    setLastBackupAt(now)
    void saveLastBackup(storage, now)
  }, [storage])

  /** Melempar BackupError kalau file tidak valid. */
  const importBackup = useCallback(
    (text: string): ImportResult => {
      const data = parseBackup(text)
      const prod = mergeById(rawProducts, data.products)
      const pan = mergeById(pantry, data.pantry)
      setProducts(prod.merged)
      setPantry(pan.merged)
      // potongan yang sudah diisi di HP ini tidak ditimpa backup
      setSettings((s) => (s.appFeePct ? s : data.settings))
      return { added: prod.added, replaced: prod.replaced, pantryAdded: pan.added }
    },
    [rawProducts, pantry],
  )

  return {
    products,
    pantry,
    order,
    settings,
    loaded,
    saveFailed: Object.values(failed).some(Boolean),
    damaged,
    damagedKept,
    dismissDamaged,
    flush,
    lastBackupAt,
    add,
    update,
    duplicate,
    setAppFeePct,
    remove,
    addPantryItem,
    updatePantryItem,
    removePantryItem,
    saveIngredientToPantry,
    setOrderQty,
    clearOrder,
    exportBackup,
    markBackedUp,
    importBackup,
  }
}

export type ProductStore = ReturnType<typeof useProducts>
