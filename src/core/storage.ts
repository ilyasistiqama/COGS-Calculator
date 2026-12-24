// Penyimpanan dibuat async supaya gampang diganti ke penyimpanan lain (mis. IndexedDB).
// Implementasi harus melempar error kalau gagal baca/tulis, supaya pengguna bisa diberi tahu.
import type { OrderLine, PantryItem, Product, Settings } from './types'
import { cleanOrderLine, cleanPantryItem, cleanProduct, cleanSettings } from './backup'

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>
  setItem(key: string, value: string): Promise<void>
  /** Beri tahu kalau isinya diubah dari tempat lain (tab lain). Mengembalikan fungsi berhenti. */
  subscribe?(onChange: (key: string) => void): () => void
}

export const KEYS = {
  products: 'kalkulator-hpp:products:v1',
  pantry: 'kalkulator-hpp:pantry:v1',
  order: 'kalkulator-hpp:order:v1',
  settings: 'kalkulator-hpp:settings:v1',
  lastBackup: 'kalkulator-hpp:last-backup:v1',
  damaged: 'kalkulator-hpp:rusak:v1',
} as const

/** corrupt = ada isinya tapi tidak bisa dibaca; blocked = penyimpanan tidak bisa diakses */
export type Loaded<T> =
  | { status: 'ok'; data: T }
  | { status: 'empty' }
  | { status: 'corrupt'; raw: string }
  | { status: 'blocked' }

const isObject = (v: unknown) => !!v && typeof v === 'object' && !Array.isArray(v)

async function load<T>(storage: KeyValueStorage, key: string, read: (v: unknown) => T | null): Promise<Loaded<T>> {
  let raw: string | null
  try {
    raw = await storage.getItem(key)
  } catch {
    return { status: 'blocked' }
  }
  if (!raw) return { status: 'empty' }
  try {
    const data = read(JSON.parse(raw))
    if (data !== null) return { status: 'ok', data }
  } catch {
    /* bukan JSON: dianggap rusak */
  }
  return { status: 'corrupt', raw }
}

const listOf =
  <T>(clean: (v: unknown) => T) =>
  (v: unknown): T[] | null =>
    Array.isArray(v) && v.every(isObject) ? v.map(clean) : null

export const loadProducts = (s: KeyValueStorage): Promise<Loaded<Product[]>> => load(s, KEYS.products, listOf(cleanProduct))
export const loadPantry = (s: KeyValueStorage): Promise<Loaded<PantryItem[]>> => load(s, KEYS.pantry, listOf(cleanPantryItem))
export const loadOrder = (s: KeyValueStorage): Promise<Loaded<OrderLine[]>> => load(s, KEYS.order, listOf(cleanOrderLine))
export const loadSettings = (s: KeyValueStorage): Promise<Loaded<Settings>> =>
  load(s, KEYS.settings, (v) => (isObject(v) ? cleanSettings(v) : null))

/** true = tersimpan, false = gagal (penuh atau diblokir) */
export async function saveJson(storage: KeyValueStorage, key: string, value: unknown): Promise<boolean> {
  try {
    await storage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export async function loadLastBackup(storage: KeyValueStorage): Promise<number | null> {
  try {
    const v = Number(await storage.getItem(KEYS.lastBackup))
    return Number.isFinite(v) && v > 0 ? v : null
  } catch {
    return null
  }
}

export const saveLastBackup = (storage: KeyValueStorage, time: number) => saveJson(storage, KEYS.lastBackup, time)

/* ---------- Data rusak: disalin dulu sebelum tempatnya dipakai lagi ---------- */

export interface DamagedData {
  key: string
  at: number
  raw: string
}

export async function loadDamaged(storage: KeyValueStorage): Promise<DamagedData[]> {
  const r = await load(storage, KEYS.damaged, (v) => (Array.isArray(v) ? (v as DamagedData[]) : null))
  return r.status === 'ok' ? r.data : []
}

/** Simpan salinan data yang rusak. false = gagal, berarti data aslinya jangan ditimpa. */
export async function keepDamaged(storage: KeyValueStorage, items: DamagedData[]): Promise<boolean> {
  return saveJson(storage, KEYS.damaged, [...(await loadDamaged(storage)), ...items])
}

export const clearDamaged = (storage: KeyValueStorage) => saveJson(storage, KEYS.damaged, [])
