'use client';
import { useState } from 'react';

export default function ImageGalleryEditor({ images, thumbnail, onChange }: { images: string[]; thumbnail: string; onChange: (images: string[], thumbnail: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true); setError('');
    let next = [...images];
    try {
      for (const file of Array.from(files)) {
        if (next.length >= 10) throw new Error('Tối đa 10 ảnh.');
        const body = new FormData(); body.append('file', file);
        const response = await fetch('/api/commerce/vendor/upload', { method: 'POST', body });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'Tải ảnh thất bại');
        next = [...next, result.url]; onChange(next, thumbnail || next[0]);
      }
    } catch (err) { setError(err instanceof Error ? err.message : 'Tải ảnh thất bại'); }
    finally { setBusy(false); }
  }
  return <fieldset className="space-y-3 rounded border p-3"><legend className="font-semibold">Ảnh sản phẩm</legend><label className="block text-sm">Tải ảnh JPEG, PNG hoặc WebP (tối đa 5 MB mỗi ảnh)<input className="mt-2 block w-full" type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} onChange={event => { void upload(event.target.files); event.target.value = ''; }} /></label>{busy && <p role="status">Đang tải ảnh...</p>}{error && <p role="alert" className="text-red-700">{error}</p>}<p className="text-sm text-gray-600">Thay đổi thứ tự ảnh chưa được hỗ trợ.</p><div className="flex flex-wrap gap-3">{images.map((url, index) => <div key={`${url}-${index}`} className="w-36 rounded border p-2"><img src={url} alt={`Ảnh sản phẩm ${index + 1}`} className="h-24 w-full object-cover" /><label className="block text-sm"><input type="radio" name="thumbnail" checked={thumbnail === url} onChange={() => onChange(images, url)} /> Ảnh chính</label><button type="button" className="text-sm" disabled={busy} onClick={() => { const next = images.filter((_, i) => i !== index); onChange(next, thumbnail === url ? next[0] || '' : thumbnail); }}>Xóa</button></div>)}</div></fieldset>;
}
