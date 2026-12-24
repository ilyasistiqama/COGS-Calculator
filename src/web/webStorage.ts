import type { KeyValueStorage } from '../core/storage'

// Versi web dari storage (localStorage). Error (penuh/diblokir) sengaja diteruskan ke pemanggil.
export const webStorage: KeyValueStorage = {
  async getItem(key) {
    return localStorage.getItem(key)
  },
  async setItem(key, value) {
    localStorage.setItem(key, value)
  },
  subscribe(onChange) {
    const onStorage = (e: StorageEvent) => {
      if (e.storageArea === localStorage && e.key) onChange(e.key)
    }
    // halaman yang dibekukan lalu dibuka lagi lewat "kembali" tidak menerima kabar dari tab lain
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) Object.keys(localStorage).forEach(onChange)
    }
    window.addEventListener('storage', onStorage)
    window.addEventListener('pageshow', onShow)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('pageshow', onShow)
    }
  },
}
