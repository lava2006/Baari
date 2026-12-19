import { QRCodeSVG } from 'qrcode.react';

export interface QrCodeBoxProps {
  value: string;
  size?: number;
  label: string;
  className?: string;
}

/**
 * Isolated QR code component so `qrcode.react` is only bundled into
 * lazy-loaded Poster and Board chunks (zero bytes on Join/Token routes).
 */
export default function QrCodeBox({ value, size = 240, label, className = '' }: QrCodeBoxProps) {
  return (
    <div
      className={['inline-flex rounded-[var(--radius-md)] bg-white p-3', className]
        .filter(Boolean)
        .join(' ')}
    >
      <QRCodeSVG
        value={value}
        size={size}
        level="M"
        bgColor="#FFFFFF"
        fgColor="#0B1020"
        title={label}
      />
    </div>
  );
}
