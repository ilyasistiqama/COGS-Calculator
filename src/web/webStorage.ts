import type { KeyValueStorage } from '../core/storage'

// Versi web dari storage (localStorage). Error (penuh/diblokir) sengaja diteruskan ke pemanggil.
export const webStorage: KeyValueStorage = {
  async getItem(key) {
    return localStorage.getItem(key)
  },
  async setItem(key, value) {
    localStorage.setItem(key, value)
  },
}
