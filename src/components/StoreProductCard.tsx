import { ArrowRight, Calendar } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  formatDateID,
  formatRelativeDays,
  formatRupiah,
} from '../lib/format';
import type { Batch, Product } from '../types';
import { ProductImage } from './ProductImage';
import { BatchStatusBadge } from './StatusBadge';

interface StoreProductCardProps {
  product: Product;
  batch: Batch;
  storeName: string;
  storeSlug?: string;
  storeCity?: string;
}

export function StoreProductCard({
  product,
  batch,
  storeName,
  storeSlug,
  storeCity,
}: StoreProductCardProps) {
  const filled = batch.quotaTotal - batch.quotaRemaining;
  const fillPercent = Math.min(
    100,
    Math.max(0, Math.round((filled / Math.max(1, batch.quotaTotal)) * 100))
  );
  const isOpen = batch.status === 'BUKA' && batch.quotaRemaining > 0;
  const isLowQuota =
    isOpen && batch.quotaRemaining <= Math.ceil(batch.quotaTotal * 0.25);

  return (
    <article className="group flex flex-col min-w-0 rounded-lg sm:rounded-xl overflow-hidden bg-[#0F172A] border border-slate-800/90 hover:border-slate-700 transition-all duration-200 hover:-translate-y-0.5">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-900">
        <ProductImage
          src={product.imageUrl}
          alt={product.name}
          category={product.category}
          className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute inset-x-0 bottom-0 h-14 sm:h-20 bg-gradient-to-t from-[#0F172A]/85 via-[#0F172A]/25 to-transparent pointer-events-none" />
      </div>

      <div className="flex-1 flex flex-col min-w-0 p-2.5 sm:p-4 lg:p-5">
        {/* Metadata Line */}
        <div className="flex items-center justify-between gap-1.5 sm:gap-3 min-w-0">
          <p className="text-[11px] sm:text-xs text-slate-400 truncate min-w-0">
            <span>{product.category}</span>
          </p>
          <BatchStatusBadge status={batch.status} />
        </div>

        <div className="mt-1 flex items-center gap-1 min-w-0 text-[10px] sm:text-[11px]">
          {storeSlug ? (
            <Link
              to={`/toko/${storeSlug}`}
              className="font-medium text-teal-400/90 hover:text-teal-300 hover:underline underline-offset-2 truncate min-w-0"
            >
              {storeName}
            </Link>
          ) : (
            <span className="font-medium text-teal-400/90 truncate min-w-0">
              {storeName}
            </span>
          )}
          {storeCity?.trim() && (
            <span className="hidden sm:inline text-slate-500 truncate shrink-0">
              <span aria-hidden="true" className="mx-1 text-slate-600">·</span>
              {storeCity}
            </span>
          )}
        </div>

        <h2 className="mt-1 sm:mt-1.5 text-[13px] sm:text-base lg:text-lg font-semibold text-slate-50 leading-snug line-clamp-2 min-h-[2.6em]">
          {product.name}
        </h2>

        <p className="mt-1 text-[11px] sm:text-xs text-slate-300 font-medium truncate">
          {batch.name}
          <span className="hidden sm:inline text-slate-500 font-normal">
            <span aria-hidden="true" className="mx-1.5 text-slate-600">·</span>
            {product.unitLabel}
          </span>
        </p>

        <p className="mt-2 sm:mt-3 font-mono tabular-nums text-sm sm:text-base lg:text-lg font-semibold text-slate-100 truncate">
          {formatRupiah(product.price)}
        </p>

        {/* Quota Progress */}
        <div className="mt-2.5 sm:mt-4 pt-2.5 sm:pt-4 border-t border-slate-800/80 space-y-1.5 sm:space-y-2">
          <div className="flex items-center justify-between gap-1 text-[10px] sm:text-xs">
            <span
              className={`truncate ${
                isLowQuota ? 'text-amber-300 font-medium' : 'text-slate-300'
              }`}
            >
              {isOpen ? (
                <>
                  <span className="sm:hidden">
                    Sisa {batch.quotaRemaining}/{batch.quotaTotal}
                  </span>
                  <span className="hidden sm:inline">
                    Sisa kuota {batch.quotaRemaining} dari {batch.quotaTotal}
                  </span>
                </>
              ) : batch.quotaRemaining === 0 ? (
                'Kuota penuh'
              ) : (
                <>
                  <span className="sm:hidden">
                    {filled}/{batch.quotaTotal} terisi
                  </span>
                  <span className="hidden sm:inline">
                    Terisi {filled} dari {batch.quotaTotal}
                  </span>
                </>
              )}
            </span>
            <span className="font-mono tabular-nums text-slate-400 shrink-0">
              {fillPercent}%
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                isLowQuota
                  ? 'bg-amber-400'
                  : isOpen
                    ? 'bg-teal-400'
                    : 'bg-slate-500'
              }`}
              style={{ width: `${fillPercent}%` }}
            />
          </div>

          <div className="flex items-center justify-between gap-1.5 pt-0.5 sm:pt-1 text-[10px] sm:text-xs text-slate-400">
            <span className="inline-flex items-center gap-1 sm:gap-1.5 min-w-0 truncate">
              <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-slate-500 shrink-0" />
              <span className="truncate">
                <span className="hidden sm:inline">Tutup </span>
                {formatDateID(batch.closeAt)}
              </span>
            </span>
            <span className="hidden sm:inline text-slate-500 whitespace-nowrap shrink-0">
              {batch.status === 'BUKA'
                ? formatRelativeDays(batch.closeAt)
                : batch.status === 'TUTUP'
                  ? 'Menunggu kirim'
                  : 'Terkirim'}
            </span>
          </div>
        </div>

        <div className="mt-auto pt-3 sm:pt-5">
          {isOpen ? (
            <Link
              to={`/checkout/${batch.id}`}
              className="w-full inline-flex items-center justify-center gap-1.5 sm:gap-2 py-2 px-2.5 sm:py-2.5 sm:px-4 rounded-lg bg-teal-400 text-slate-950 text-xs sm:text-sm font-semibold hover:bg-teal-300 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0F172A]"
            >
              <span className="sm:hidden">Pesan</span>
              <span className="hidden sm:inline">Pesan Sekarang</span>
              <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            </Link>
          ) : (
            <button
              type="button"
              disabled
              className="w-full inline-flex items-center justify-center py-2 px-2.5 sm:py-2.5 sm:px-4 rounded-lg bg-slate-800/70 text-slate-500 text-[11px] sm:text-sm font-medium cursor-not-allowed border border-slate-700/50 whitespace-nowrap truncate"
            >
              {batch.status === 'SELESAI' ? 'Selesai' : 'Ditutup'}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
