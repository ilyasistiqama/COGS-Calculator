// Export / import backup. Fungsi murni.
import type { Ingredient, OrderLine, OtherCost, PantryItem, Product, Settings } from './types'
import { laborAmount, uid } from './factory'
import { fileDate } from './format'

export const BACKUP_APP = 'kalkulator-hpp'
/** v1: produk saja · v2: + harga bahan tersimpan */
export const BACKUP_VERSION = 2

export interface BackupFile {
  app: typeof BACKUP_APP
  version: number
  exportedAt: string
  products: Product[]
  pantry: PantryItem[]
  settings?: Settings
}

export interface BackupData {
  products: Product[]
  pantry: PantryItem[]
  settings: Settings
}

export function createBackup(products: Product[], pantry: PantryItem[] = [], settings?: Settings): string {
  const data: BackupFile = {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    products,
    pantry,
    settings,
  }
  return JSON.stringify(data, null, 2)
}

/** Nama file, misal: backup-hpp-2026-11-13.json */
export function backupFileName(date = new Date()): string {
  return `backup-hpp-${fileDate(date)}.json`
}

export class BackupError extends Error {}

const n = (v: unknown, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fallback)
const s = (v: unknown, fallback = '') => (typeof v === 'string' ? v.slice(0, 200) : fallback)
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {})

function cleanIngredient(raw: unknown): Ingredient {
  const r = obj(raw)
  return {
    id: s(r.id) || uid(),
    name: s(r.name),
    buyPrice: n(r.buyPrice),
    buyQty: n(r.buyQty),
    unit: s(r.unit, 'g') || 'g',
    useQty: n(r.useQty),
    useUnit: s(r.useUnit) || null,
    pantryId: s(r.pantryId) || null,
  }
}

export function cleanPantryItem(raw: unknown): PantryItem {
  const r = obj(raw)
  return {
    id: s(r.id) || uid(),
    name: s(r.name),
    buyPrice: n(r.buyPrice),
    buyQty: n(r.buyQty),
    unit: s(r.unit, 'g') || 'g',
    updatedAt: n(r.updatedAt, Date.now()),
  }
}

function cleanCost(raw: unknown): OtherCost {
  const r = obj(raw)
  const base = { id: s(r.id) || uid(), name: s(r.name), amount: n(r.amount), perPcs: r.perPcs === true }
  if (!r.labor || typeof r.labor !== 'object') return base
  const l = obj(r.labor)
  const labor = { minutes: n(l.minutes), ratePerHour: n(l.ratePerHour) }
  return { ...base, perPcs: false, labor, amount: laborAmount(labor) }
}

export function cleanOrderLine(raw: unknown): OrderLine {
  const r = obj(raw)
  return { productId: s(r.productId), qty: n(r.qty) }
}

export function cleanSettings(raw: unknown): Settings {
  const fee = n(obj(raw).appFeePct)
  return { appFeePct: fee < 100 ? fee : 0 }
}

export function cleanProduct(raw: unknown): Product {
  const r = obj(raw)
  const custom = n(r.customPrice, 0)
  return {
    id: s(r.id) || uid(),
    name: s(r.name),
    ingredients: Array.isArray(r.ingredients) ? r.ingredients.map(cleanIngredient) : [],
    costs: Array.isArray(r.costs) ? r.costs.map(cleanCost) : [],
    yieldQty: n(r.yieldQty, 1),
    markupPct: n(r.markupPct, 40),
    customPrice: custom > 0 ? custom : null,
    updatedAt: n(r.updatedAt, Date.now()),
  }
}

/** Baca & validasi isi file backup. Melempar BackupError dengan pesan yang ramah. */
export function parseBackup(text: string): BackupData {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new BackupError('File ini bukan file backup yang valid.')
  }
  const d = obj(data)
  if (d.app !== BACKUP_APP || !Array.isArray(d.products)) {
    throw new BackupError('File ini bukan backup dari Kalkulator HPP.')
  }
  if (n(d.version) > BACKUP_VERSION) {
    throw new BackupError('Backup ini dari versi aplikasi yang lebih baru. Perbarui aplikasimu dulu.')
  }
  return {
    products: d.products.map(cleanProduct),
    pantry: Array.isArray(d.pantry) ? d.pantry.map(cleanPantryItem) : [],
    settings: cleanSettings(d.settings),
  }
}

/**
 * Gabungkan backup ke data sekarang. Produk dengan id sama diganti versi backup,
 * produk lain tetap ada — jadi tidak ada data yang hilang.
 */
export function mergeProducts(current: Product[], incoming: Product[]) {
  const { merged, added, replaced } = mergeById(current, incoming)
  return { merged, added, replaced }
}

export function mergeById<T extends { id: string; updatedAt: number }>(current: T[], incoming: T[]) {
  const byId = new Map(current.map((p) => [p.id, p]))
  let added = 0
  let replaced = 0
  for (const p of incoming) {
    if (byId.has(p.id)) replaced++
    else added++
    byId.set(p.id, p)
  }
  const merged = [...byId.values()].sort((a, b) => b.updatedAt - a.updatedAt)
  return { merged, added, replaced }
}
