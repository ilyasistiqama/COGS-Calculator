import { useEffect } from 'react'
import { TriangleAlert } from 'lucide-react'
import { backupFileName } from '../../core/backup'
import { fileDate } from '../../core/format'
import type { ProductStore } from '../../core/useProducts'
import { downloadText } from '../backupWeb'
import { useDialog } from './dialogContext'

const action = 'rounded-full bg-surface px-3.5 py-1.5 text-[0.8rem] font-medium text-ink ring-1 ring-line'

/** Peringatan kalau data gagal disimpan atau data lama tidak bisa dibaca. */
export function StorageNotice({ store }: { store: ProductStore }) {
  const { saveFailed, damaged, damagedKept, exportBackup, dismissDamaged } = store
  const { confirm, toast } = useDialog()

  useEffect(() => {
    if (saveFailed) toast('Perubahan gagal disimpan di HP ini', 'error')
  }, [saveFailed, toast])

  if (!saveFailed && !damaged.length) return null
  return (
    <div role="alert" className="mx-auto grid max-w-xl gap-3 px-5 pt-4">
      {saveFailed && (
        <div className="rounded-2xl bg-loss-soft px-4 py-3 text-sm text-loss">
          <p className="flex items-center gap-2 font-medium">
            <TriangleAlert size={16} strokeWidth={1.75} className="shrink-0" /> Perubahan belum tersimpan
          </p>
          <p className="mt-1">
            Penyimpanan browser penuh atau diblokir. Jangan tutup halaman ini dulu, unduh backup supaya datamu aman.
          </p>
          <button className={`${action} mt-2.5`} onClick={() => downloadText(exportBackup(), backupFileName())}>
            Unduh backup
          </button>
        </div>
      )}
      {damaged.length > 0 && (
        <div className="rounded-2xl bg-loss-soft px-4 py-3 text-sm text-loss">
          <p className="flex items-center gap-2 font-medium">
            <TriangleAlert size={16} strokeWidth={1.75} className="shrink-0" /> Sebagian data lama tidak bisa dibaca
          </p>
          <p className="mt-1">
            {damagedKept
              ? 'Data itu tidak dihapus, salinannya masih ada di HP ini. Kalau punya file backup, pulihkan lewat menu backup.'
              : 'Data itu belum bisa disalin, jadi tidak ditimpa. Perubahan baru tidak tersimpan. Unduh datanya sekarang.'}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button
              className={action}
              onClick={() => downloadText(JSON.stringify(damaged, null, 2), `data-rusak-hpp-${fileDate()}.json`)}
            >
              Unduh data lama
            </button>
            {damagedKept && (
              <button
                className="px-2 text-[0.8rem] font-medium underline underline-offset-4"
                onClick={async () => {
                  const ok = await confirm({
                    title: 'Hapus salinan data lama?',
                    message: 'Setelah dihapus, data yang rusak itu tidak bisa dicoba dipulihkan lagi.',
                    confirmLabel: 'Hapus',
                    tone: 'danger',
                  })
                  if (ok) dismissDamaged()
                }}
              >
                Hapus salinannya
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
