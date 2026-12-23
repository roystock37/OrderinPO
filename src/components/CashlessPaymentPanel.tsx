import {
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { useOrderin } from '../context/OrderinContext';
import { formatRupiah } from '../lib/format';
import { formatPaymentSummary } from '../lib/payment';
import type { Order, StorePaymentMethod } from '../types';

interface CashlessPaymentPanelProps {
  order: Order;
  storeName?: string;
  paymentMethods: StorePaymentMethod[];
}

export function CashlessPaymentPanel({
  order,
  storeName = 'toko',
  paymentMethods,
}: CashlessPaymentPanelProps) {
  const { confirmPayment, notify } = useOrderin();
  const [selectedMethodId, setSelectedMethodId] = useState<string>(
    paymentMethods[0]?.id ?? ''
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const selectedMethod =
    paymentMethods.find((m) => m.id === selectedMethodId) ?? paymentMethods[0];

  const handleCopy = async (text: string, key: string, label: string) => {
    const clean = text.replace(/\s+/g, '');
    try {
      await navigator.clipboard.writeText(clean);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = clean;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedKey(key);
    notify({
      type: 'info',
      title: `${label} disalin`,
      description: clean,
    });
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleConfirm = () => {
    if (!selectedMethod) return;
    setIsProcessing(true);
    window.setTimeout(() => {
      confirmPayment(order.id, {
        method: selectedMethod.type === 'BANK' ? 'TRANSFER_BANK' : 'EWALLET',
        provider: selectedMethod.provider,
      });
      setIsProcessing(false);
    }, 550);
  };

  // Already paid state
  if (order.status !== 'MENUNGGU_BAYAR' && order.payment) {
    return (
      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-emerald-200">
              Pembayaran Nontunai Terverifikasi
            </p>
            <p className="text-xs text-slate-300 mt-1 break-words">
              {formatPaymentSummary(order.payment.method, order.payment.provider)}
              {order.payment.referenceCode && (
                <>
                  <span aria-hidden="true" className="mx-1.5 text-slate-500">·</span>
                  <span className="font-mono text-slate-200 break-all">
                    {order.payment.referenceCode}
                  </span>
                </>
              )}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="min-w-0">
          <h4 className="text-sm font-semibold text-slate-100">
            Tujuan Pembayaran {storeName}
          </h4>
          <p className="text-xs text-slate-400 mt-0.5">
            Nominal tepat membantu verifikasi pesanan lebih cepat.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            handleCopy(String(order.totalPrice), 'amount', 'Nominal pembayaran')
          }
          className="inline-flex items-center gap-1.5 font-mono tabular-nums text-sm font-semibold text-teal-400 hover:text-teal-300 cursor-pointer shrink-0"
        >
          <span>{formatRupiah(order.totalPrice)}</span>
          {copiedKey === 'amount' ? (
            <Check className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <Copy className="w-3.5 h-3.5 text-slate-400" />
          )}
        </button>
      </div>

      {paymentMethods.length === 0 ? (
        <div className="rounded-xl bg-[#0B1120] border border-slate-800 p-5 text-center">
          <p className="text-sm font-medium text-slate-200">
            Instruksi pembayaran akan diinformasikan langsung oleh admin toko.
          </p>
        </div>
      ) : (
        <>
          <div className="space-y-2.5">
            {paymentMethods.map((pm) => {
              const isBank = pm.type === 'BANK';
              const Icon = isBank ? Building2 : Wallet;
              const isSelected = selectedMethod?.id === pm.id;
              const copyId = `pm-${pm.id}`;

              return (
                <div
                  key={pm.id}
                  onClick={() => setSelectedMethodId(pm.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedMethodId(pm.id);
                    }
                  }}
                  className={`rounded-xl bg-[#0B1120] border p-3.5 sm:p-4 space-y-2 transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-teal-500/60'
                      : 'border-slate-800/90 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5 min-w-0">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span
                        className={`mt-0.5 w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${
                          isBank
                            ? 'bg-teal-500/10 border-teal-500/25 text-teal-400'
                            : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400'
                        }`}
                      >
                        <Icon className="w-4 h-4" strokeWidth={1.8} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-100 leading-snug">
                          {pm.provider}{' '}
                          <span className="text-[11px] font-normal text-slate-400">
                            · {isBank ? 'Bank' : 'Dompet Digital'}
                          </span>
                        </p>
                        <p className="font-mono tabular-nums text-base font-semibold text-slate-50 tracking-wide mt-0.5 break-all">
                          {pm.accountNumber}
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5 break-words">
                          a.n. <span className="text-slate-200">{pm.accountName}</span>
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleCopy(
                          pm.accountNumber,
                          copyId,
                          `Nomor ${pm.provider}`
                        );
                      }}
                      className="shrink-0 inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-slate-700 bg-slate-900 text-xs font-medium text-slate-200 hover:bg-slate-800 hover:border-teal-500/40 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {copiedKey === copyId ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          Disalin
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Salin Nomor
                        </>
                      )}
                    </button>
                  </div>

                  {pm.note && (
                    <p className="text-xs text-slate-400 pt-2 border-t border-slate-800/80 leading-relaxed break-words">
                      {pm.note}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          <button
            type="button"
            disabled={isProcessing || !selectedMethod}
            onClick={handleConfirm}
            className="w-full min-h-[42px] px-4 rounded-lg bg-emerald-500 text-slate-950 text-sm font-semibold hover:bg-emerald-400 disabled:opacity-60 disabled:cursor-wait transition-colors cursor-pointer"
          >
            {isProcessing
              ? 'Memverifikasi pembayaran...'
              : `Saya Sudah Bayar via ${selectedMethod?.provider ?? ''}`}
          </button>
          <p className="text-[11px] text-slate-500 text-center">
            Simulasi: menekan tombol ini langsung memperbarui status pesanan ke LUNAS dan mencatat riwayat pembayaran.
          </p>
        </>
      )}
    </div>
  );
}

