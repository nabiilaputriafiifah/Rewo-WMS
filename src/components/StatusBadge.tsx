import React from 'react';
import { BatchStatus, StockStatus, TransferStatus } from '../types/wms';
import { useLanguage } from '../i18n/LanguageContext';

type AnyStatus = StockStatus | BatchStatus | TransferStatus | 'Pending Review' | 'Adjusted';

const STATUS_STYLES: Record<AnyStatus, { bg: string; text: string; ring: string }> = {
  'In Stock': {
    bg: 'bg-[#EEF4D6]',
    text: 'text-[#2D4525]',
    ring: 'ring-[#C9D898]',
  },
  Safe: {
    bg: 'bg-[#EEF4D6]',
    text: 'text-[#2D4525]',
    ring: 'ring-[#C9D898]',
  },
  Received: {
    bg: 'bg-[#EEF4D6]',
    text: 'text-[#2D4525]',
    ring: 'ring-[#C9D898]',
  },
  Adjusted: {
    bg: 'bg-[#EEF4D6]',
    text: 'text-[#2D4525]',
    ring: 'ring-[#C9D898]',
  },
  'Low Stock': {
    bg: 'bg-[#FEF3DC]',
    text: 'text-[#8C5310]',
    ring: 'ring-[#F2D59B]',
  },
  'Expiring Soon': {
    bg: 'bg-[#FEF3DC]',
    text: 'text-[#8C5310]',
    ring: 'ring-[#F2D59B]',
  },
  Requested: {
    bg: 'bg-[#F0F1EB]',
    text: 'text-[#464E46]',
    ring: 'ring-[#D4D8CC]',
  },
  'Pending Review': {
    bg: 'bg-[#FEF3DC]',
    text: 'text-[#8C5310]',
    ring: 'ring-[#F2D59B]',
  },
  Approved: {
    bg: 'bg-[#E5ECE6]',
    text: 'text-[#24372D]',
    ring: 'ring-[#BAC9BC]',
  },
  Shipped: {
    bg: 'bg-[#E7F0F5]',
    text: 'text-[#1F4E66]',
    ring: 'ring-[#BDD4E0]',
  },
  'Out of Stock': {
    bg: 'bg-[#FCEAEA]',
    text: 'text-[#8E2424]',
    ring: 'ring-[#EFC3C3]',
  },
  Expired: {
    bg: 'bg-[#FCEAEA]',
    text: 'text-[#8E2424]',
    ring: 'ring-[#EFC3C3]',
  },
  Rejected: {
    bg: 'bg-[#FCEAEA]',
    text: 'text-[#8E2424]',
    ring: 'ring-[#EFC3C3]',
  },
};

export const StatusBadge: React.FC<{ status: AnyStatus }> = ({ status }) => {
  const { tStatus } = useLanguage();
  const style = STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium ring-1 ring-inset whitespace-nowrap shrink-0 ${style.bg} ${style.text} ${style.ring}`}
    >
      {tStatus(status)}
    </span>
  );
};
