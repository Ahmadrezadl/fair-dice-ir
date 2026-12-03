'use client';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export function QR({ value }: { value: string }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    QRCode.toDataURL(value, { margin: 1, width: 300, errorCorrectionLevel: value.length > 1200 ? 'L' : 'M', color: { dark: '#0a1124', light: '#ffffff' } })
      .then(setSrc)
      .catch(() => setSrc(''));
  }, [value]);
  if (!src) return null;
  return <img className="qr" src={src} alt="QR" />;
}
