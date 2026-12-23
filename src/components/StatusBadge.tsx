import { BATCH_STATUS_META, ORDER_STATUS_META } from '../lib/format';
import type { BatchStatus, OrderStatus } from '../types';

export function BatchStatusBadge({ status }: { status: BatchStatus }) {
  const meta = BATCH_STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] font-mono font-medium tracking-wide rounded whitespace-nowrap shrink-0 ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const meta = ORDER_STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-mono font-medium tracking-wide rounded whitespace-nowrap shrink-0 ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}
