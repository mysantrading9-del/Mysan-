import React, { useState } from 'react';
import { MASCOT_IMAGE_URL } from '../i18n';
import { OFFICIAL_BANNER_URL } from '../languages';

interface MonogramProps {
  className?: string;
}

/**
 * Vector architectural EM monogram faithful to ENTREPRISE MYSAN BATIMENT's brand mark.
 */
export const MysanMonogramSvg: React.FC<MonogramProps> = ({ className = 'h-6 w-6' }) => (
  <svg
    viewBox="0 0 128 128"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M22 104V40L68 12V104H54V34L36 45V60L51 51V65L36 74V90H51V104H22Z"
      fill="#FFA100"
    />
    <path
      d="M74 104V40L106 21V104H90V90H94V41L86 46V104H74Z"
      fill="#FFA100"
    />
    <path d="M54 68L86 49V63L54 82V68Z" fill="#FFA100" />
  </svg>
);

interface OfficialLogoProps {
  className?: string;
  compact?: boolean;
}

/**
 * Displays the user's official logo image on authentic #0044A0 cobalt canvas with graceful SVG fallback.
 */
export const MysanOfficialLogo: React.FC<OfficialLogoProps> = ({
  className = '',
  compact = false,
}) => {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#0044A0] text-center text-white ${
          compact ? 'px-3 py-2.5' : 'px-5 py-4'
        } ${className}`}
      >
        <MysanMonogramSvg className={compact ? 'h-9 w-9' : 'h-14 w-14'} />
        <div className="mt-1.5 font-display text-xs font-extrabold tracking-wide text-white">
          ENTREPRISE MYSAN BÂTIMENT
        </div>
        {!compact && (
          <div className="mt-0.5 text-[10px] font-semibold tracking-widest text-[#FFA100]">
            CONSTRUIRE · RÉNOVER · INNOVER
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`overflow-hidden bg-[#0044A0] flex items-center justify-center ${className}`}
    >
      <img
        src={OFFICIAL_BANNER_URL}
        alt="Logo officiel ENTREPRISE MYSAN BÂTIMENT"
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className="h-full w-full object-contain"
      />
    </div>
  );
};

interface MascotAvatarProps {
  className?: string;
  alt?: string;
}

export const MysanMascotAvatar: React.FC<MascotAvatarProps> = ({
  className = 'h-10 w-10',
  alt = 'MYSAN IA',
}) => {
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <div
        className={`flex items-center justify-center bg-[#0044A0] text-white ${className}`}
      >
        <MysanMonogramSvg className="h-3/4 w-3/4" />
      </div>
    );
  }

  return (
    <img
      src={MASCOT_IMAGE_URL}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`object-cover ${className}`}
    />
  );
};
