import React from 'react';
import type { GarmentTemplate } from '../types/atelier';

/** Original, locally rendered garment artwork for the Step 1 outfit picker. */
export const GarmentArtwork: React.FC<{ garment: GarmentTemplate; className?: string }> = ({ garment, className = '' }) => {
  if (garment.imageUrl) {
    return <img src={garment.imageUrl} alt={`${garment.name} outfit`} className={`h-full w-full object-cover object-[center_12%] ${className}`} loading="lazy" />;
  }
  const label = `${garment.name} illustration`;
  const key = `${garment.id} ${garment.name} ${garment.categoryLabel}`.toLowerCase();
  const isDress = /dress|bridal|lehenga|choli|blouse|kurti|girls dresses/.test(key);
  const isLower = /pants|pant|trouser|palazzo|chinos/.test(key);
  const isEthnic = /kurta|sherwani|indo-western|ethnic|lehenga/.test(key);
  const isOuter = /blazer|coat|suit|safari|sherwani/.test(key);
  const isTop = !isDress && !isLower;
  const hue = [...garment.id].reduce((value, character) => value + character.charCodeAt(0), 0) % 3;
  const palette = [
    { bg: '#E8E0D4', cloth: '#254338', trim: '#C6A46B', shade: '#172B24' },
    { bg: '#E8DDD9', cloth: '#843E49', trim: '#D7B879', shade: '#592C36' },
    { bg: '#DCE3E0', cloth: '#344A68', trim: '#C9AD7C', shade: '#243249' },
  ][hue];

  return (
    <div className={`relative overflow-hidden ${className}`} role="img" aria-label={label}>
      <svg viewBox="0 0 480 360" className="h-full w-full" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id={`bg-${garment.id}`} x1="0" y1="0" x2="1" y2="1">
            <stop stopColor={palette.bg} />
            <stop offset="1" stopColor="#F7F2EA" />
          </linearGradient>
          <linearGradient id={`cloth-${garment.id}`} x1="0" y1="0" x2="1" y2="1">
            <stop stopColor={palette.cloth} />
            <stop offset="1" stopColor={palette.shade} />
          </linearGradient>
          <pattern id={`grain-${garment.id}`} width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <path d="M0 0v12" stroke={palette.trim} strokeOpacity=".16" strokeWidth="2" />
          </pattern>
        </defs>
        <rect width="480" height="360" fill={`url(#bg-${garment.id})`} />
        <circle cx="365" cy="83" r="122" fill="#fff" opacity=".28" />
        <path d="M0 319Q118 286 236 317t244 1v42H0z" fill="#D3C7B6" opacity=".4" />
        {/* Head and neck form */}
        <ellipse cx="240" cy="66" rx="30" ry="36" fill="#B98568" />
        <path d="M220 91h40v35h-40z" fill="#B98568" />
        <ellipse cx="240" cy="55" rx="31" ry="31" fill="#312A28" />
        <path d="M208 61q4-47 34-42 26 1 31 37-23-17-65 5" fill="#312A28" />
        {/* Original fashion-flat silhouettes with tailored seams and trims */}
        {isDress ? (
          <g>
            <path d="M214 119q26 14 52 0l24 22-18 30 37 128q-69 31-138 0l37-128-18-30z" fill={`url(#cloth-${garment.id})`} />
            <path d={isEthnic ? 'M214 126q26 17 52 0l12 32-64 0z' : 'M217 121q23 21 46 0l-9 37h-28z'} fill="#F1E8D9" />
            <path d="M214 126l-42 37 17 17 37-29m40-25 42 37-17 17-37-29" fill={`url(#cloth-${garment.id})`} />
            <path d="M177 179l13-13m114 13-13-13M170 287q70 20 140 0" fill="none" stroke={palette.trim} strokeWidth="4" />
            <path d="M240 161v114" stroke={palette.trim} strokeOpacity=".75" strokeWidth="2" />
            {isEthnic && <path d="M201 209h78m-84 20h90m-95 20h100m-106 20h112" stroke={palette.trim} strokeOpacity=".8" strokeWidth="3" />}
          </g>
        ) : isLower ? (
          <g>
            <path d="M214 119h52l22 48-14 137h-43l9-112-12 0 9 112h-43l-14-137z" fill={`url(#cloth-${garment.id})`} />
            <path d="M211 125h58m-38 67h25m-33 110h34m-77-143 25 2m71-2-25 2" fill="none" stroke={palette.trim} strokeWidth="3" />
            <path d="M214 132l26 12 26-12" fill="none" stroke="#F1E8D9" strokeWidth="4" />
          </g>
        ) : (
          <g>
            <path d="M214 119q26 14 52 0l24 21-18 36 25 114q-57 16-114 0l25-114-18-36z" fill={`url(#cloth-${garment.id})`} />
            <path d="M214 126l-43 37 18 18 37-29m40-26 43 37-18 18-37-29" fill={`url(#cloth-${garment.id})`} />
            {isOuter ? <path d="M214 121l26 39-17 27 17 101-33-5 12-116-22-27zm52 0-26 39 17 27-17 101 33-5-12-116 22-27z" fill={palette.shade} stroke={palette.trim} strokeOpacity=".65" strokeWidth="2" /> : <path d="M220 121l20 20 20-20-8 32h-24z" fill="#F1E8D9" />}
            <path d="M240 154v125m-9-87h18" stroke={palette.trim} strokeOpacity=".75" strokeWidth="2" />
            {[183, 207].map((y) => <circle key={y} cx="250" cy={y} r="2.6" fill={palette.trim} />)}
            {isEthnic && <path d="M216 218h48m-53 16h58m-63 16h68" stroke={palette.trim} strokeWidth="2" opacity=".8" />}
          </g>
        )}
        {isTop && <path d="M200 169l-12 9m104-9 12 9" stroke={palette.trim} strokeWidth="3" />}
        <text x="24" y="332" fill="#4D514B" fontSize="11" fontFamily="Georgia,serif" letterSpacing="2">ATELIER · MADE TO MEASURE</text>
      </svg>
    </div>
  );
};
