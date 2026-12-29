import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false }) => {
  return (
    <div className="flex items-center gap-3 min-w-0">
      <div className="w-9 h-9 rounded-xl bg-[#D5E3A0]/15 border border-[#D5E3A0]/30 flex items-center justify-center shrink-0">
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          {/* Minimalist egg silhouette */}
          <path
            d="M12 2.75C8.5 2.75 5.5 8.1 5.5 13.4C5.5 17.6 8.35 20.75 12 20.75C15.65 20.75 18.5 17.6 18.5 13.4C18.5 8.1 15.5 2.75 12 2.75Z"
            stroke="#D5E3A0"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          {/* Integrated leaf vein inside egg */}
          <path
            d="M12 18.5C12 14.4 13.8 11.4 16.2 9.8C13.2 9.8 10.6 11.6 9.9 14.3C9.6 15.6 10.2 17.1 12 18.5Z"
            fill="#D5E3A0"
          />
          <path
            d="M12 18.5C12 15.5 11.3 13.2 9.7 11.4"
            stroke="#24372D"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      </div>
      {!compact && (
        <div className="min-w-0">
          <div className="text-[13px] font-bold tracking-[0.04em] text-white leading-tight truncate">
            REWO BERDAYA
          </div>
          <div className="text-[11px] font-medium text-[#D5E3A0] tracking-[0.08em] leading-tight mt-0.5 truncate">
            GROUP · WMS
          </div>
        </div>
      )}
    </div>
  );
};
