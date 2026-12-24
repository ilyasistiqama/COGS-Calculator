/**
 * Simpan otomatis dengan jeda supaya tidak menulis tiap ketikan.
 * flush() menulis perubahan yang masih menunggu, dipanggil saat halaman ditutup.
 */
export function createAutosaver<T>(save: (v: T) => Promise<boolean>, onResult: (ok: boolean) => void, delay = 300) {
  let timer: ReturnType<typeof setTimeout> | undefined
  let pending: { value: T } | null = null

  const flush = () => {
    clearTimeout(timer)
    if (!pending) return
    const { value } = pending
    pending = null
    void save(value).then(onResult)
  }

  return {
    push(value: T) {
      pending = { value }
      clearTimeout(timer)
      timer = setTimeout(flush, delay)
    },
    flush,
  }
}
