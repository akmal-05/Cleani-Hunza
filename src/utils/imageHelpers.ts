/**
 * Generates crisp inline SVG data URIs as fallback or demo snapshots for reports
 * so there are never broken images even offline or in localStorage.
 */
export function makeSampleScenePhoto(
  variant: 'litter' | 'cleaned' | 'lake_litter' | 'lake_cleaned' | 'bazaar_litter' | 'bazaar_cleaned',
  label: string
): string {
  const isClean = variant === 'cleaned' || variant === 'lake_cleaned' || variant === 'bazaar_cleaned';
  const isLake = variant === 'lake_litter' || variant === 'lake_cleaned';
  const skyTop = isClean ? '#BAE6FD' : '#CBD5E1';
  const skyBottom = isClean ? '#E0F2FE' : '#E2E8F0';
  const lakeColor = isLake ? '#0284C7' : '#0F766E';
  const safeLabel = label.replace(/[<>&"']/g, '').slice(0, 28);

  const litterItems = isClean
    ? `
      <circle cx="90" cy="148" r="5" fill="#16A34A" opacity="0.85"/>
      <circle cx="108" cy="152" r="4" fill="#22C55E" opacity="0.85"/>
      <path d="M235 142 l6 6 l12 -12" stroke="#16A34A" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    `
    : `
      <rect x="78" y="144" width="16" height="8" rx="2" transform="rotate(-14 78 144)" fill="#EF4444"/>
      <rect x="115" y="150" width="12" height="10" rx="2" transform="rotate(18 115 150)" fill="#F59E0B"/>
      <ellipse cx="164" cy="149" rx="10" ry="5" fill="#FFFFFF" opacity="0.9"/>
      <rect x="208" y="146" width="15" height="7" rx="2" transform="rotate(-8 208 146)" fill="#3B82F6"/>
    `;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${skyTop}"/>
        <stop offset="100%" stop-color="${skyBottom}"/>
      </linearGradient>
    </defs>
    <rect width="320" height="180" fill="url(#sky)"/>
    <path d="M0 118 L52 54 L104 96 L168 36 L232 92 L282 58 L320 105 L320 180 L0 180 Z" fill="#476A61"/>
    <path d="M168 36 L146 66 L162 62 L176 70 L189 60 Z" fill="#FFFFFF" opacity="0.92"/>
    <path d="M52 54 L38 74 L50 71 L62 76 Z" fill="#FFFFFF" opacity="0.85"/>
    <path d="M0 120 Q90 108 180 122 T320 116 L320 180 L0 180 Z" fill="${lakeColor}" opacity="0.82"/>
    <path d="M0 138 Q160 128 320 138 L320 180 L0 180 Z" fill="#D6E4DF"/>
    ${litterItems}
    <rect x="12" y="12" width="174" height="22" rx="6" fill="#17332B" fill-opacity="0.72"/>
    <text x="22" y="27" font-family="sans-serif" font-size="11" font-weight="600" fill="#FFFFFF">${safeLabel}</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * Resizes an uploaded image file cleanly in-browser so it fits comfortably in localStorage.
 */
export function readAndResizeImageFile(file: File, maxWidth = 720): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / (img.width || maxWidth));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Ensures any raster data URL stays below maxChars (default ~140 KB) for Firestore fallback.
 */
export function compressImageDataUrlToLimit(
  dataUrl: string,
  maxChars = 140000
): Promise<string> {
  if (!dataUrl || dataUrl.length <= maxChars || dataUrl.startsWith('http') || dataUrl.startsWith('data:image/svg+xml')) {
    return Promise.resolve(dataUrl);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      let width = Math.min(540, img.width || 540);
      let height = Math.max(1, Math.round((img.height || 360) * (width / (img.width || width))));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl.slice(0, maxChars));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      let out = canvas.toDataURL('image/jpeg', 0.65);
      if (out.length > maxChars) {
        width = Math.round(width * 0.7);
        height = Math.round(height * 0.7);
        canvas.width = width;
        canvas.height = height;
        ctx.drawImage(img, 0, 0, width, height);
        out = canvas.toDataURL('image/jpeg', 0.5);
      }
      resolve(out);
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
