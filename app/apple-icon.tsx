import { ImageResponse } from 'next/og';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function Icon() {
  return new ImageResponse(
    <div style={{ width: 180, height: 180, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 14, paddingBottom: 46, background: '#141517' }}>
      {[36, 60, 88].map((h, i) => <div key={h} style={{ width: 26, height: h, borderRadius: 6, background: ['#5b5e63', '#94979c', '#e4e5e7'][i] }} />)}
    </div>, size);
}
