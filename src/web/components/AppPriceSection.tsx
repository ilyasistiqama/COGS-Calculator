import { appPrice } from '../../core/appPrice'
import { rupiah } from '../../core/format'
import { HINTS } from '../../core/hints'
import { NumberField } from './NumberField'
import { Segmented } from './Segmented'
import { HintToggle } from './Hint'
import { card, cx, label, serifNum } from '../ui'

const FEE_PRESETS = [0, 20, 25, 30]

/** Harga untuk GoFood/GrabFood/ShopeeFood supaya untungnya tidak habis dipotong komisi. */
export function AppPriceSection({
  sellPrice,
  hppPerPcs,
  feePct,
  onFee,
}: {
  sellPrice: number
  hppPerPcs: number
  feePct: number
  onFee: (pct: number) => void
}) {
  const r = appPrice(sellPrice, hppPerPcs, feePct)
  const same = r?.samePrice

  return (
    <section className={cx(card, 'mb-4')}>
      <div className="flex flex-wrap items-center gap-x-3">
        <span className="font-serif text-sm text-gold tabular-nums">05</span>
        <h2 className="flex-1 font-serif text-[1.35rem] font-medium tracking-tight">Harga di aplikasi</h2>
        <HintToggle hint={HINTS.aplikasi} />
      </div>
      <p className="mt-1 mb-4 text-sm text-muted">Jualan di GoFood, GrabFood, atau ShopeeFood? Opsional.</p>

      <span className={label}>Potongan aplikasi (berlaku untuk semua produk)</span>
      <div className="flex gap-2.5 max-[385px]:flex-wrap">
        <Segmented
          ariaLabel="Potongan aplikasi"
          className="flex-1"
          value={feePct}
          onChange={onFee}
          options={FEE_PRESETS.map((f) => ({ value: f, label: `${f}%` }))}
        />
        <NumberField
          value={feePct}
          suffix="%"
          ariaLabel="Potongan aplikasi lainnya"
          className="ml-auto w-24"
          onChange={(n) => onFee(Math.min(n, 99))}
        />
      </div>

      {r && same && (
        <>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <div className="rounded-xl bg-gold-soft px-3.5 py-2.5">
              <p className="text-[0.72rem] text-muted">Pasang di aplikasi</p>
              <p className={cx(serifNum, 'text-xl')}>{rupiah(r.price)}</p>
            </div>
            <div className="rounded-xl bg-sunken px-3.5 py-2.5">
              <p className="text-[0.72rem] text-muted">Kamu terima</p>
              <p className={cx(serifNum, 'text-xl')}>{rupiah(r.received)}</p>
              <p className={cx('text-[0.75rem] font-medium', r.profit < 0 ? 'text-loss' : 'text-ok')}>
                {r.profit < 0 ? 'Rugi' : 'Untung'} {rupiah(Math.abs(r.profit))}
              </p>
            </div>
          </div>
          <p className="mt-2.5 text-[0.78rem] text-muted">
            Kalau harganya disamakan {rupiah(sellPrice)}, kamu cuma terima {rupiah(same.received)} dan{' '}
            <b className={cx('font-medium', same.profit < 0 ? 'text-loss' : 'text-ink')}>
              {same.profit < 0 ? 'rugi' : 'untung'} {rupiah(Math.abs(same.profit))}
            </b>{' '}
            per pcs.
          </p>
        </>
      )}
    </section>
  )
}
