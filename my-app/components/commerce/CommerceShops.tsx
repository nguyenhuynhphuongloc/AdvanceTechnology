'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button, Card, CardContent, Input } from '@/components/marketplace/MarketplaceUI';
import { commerceRequest } from '@/lib/commerce/client';
import CommerceCatalog from './CommerceCatalog';

type Seller = { id: string; name: string; handle: string; description?: string | null; logo?: string | null; banner?: string | null };
export default function CommerceShops({ params }: { params?: Promise<{ slug: string }> }) {
  const [slug, setSlug] = useState('');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [offset, setOffset] = useState(0);
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => { if (params) params.then(value => setSlug(value.slug)); }, [params]);
  useEffect(() => {
    if (params && !slug) return;
    const controller = new AbortController(); setLoading(true); setError('');
    const query = new URLSearchParams({ offset: String(offset), ...(params ? { handle: slug } : { q: search }) });
    commerceRequest<{ sellers: Seller[]; count: number }>(`data/store-sellers?${query}`, { signal: controller.signal }).then(data => { setSellers(data.sellers); setCount(data.count); }).catch(error => { if (!controller.signal.aborted) setError(error.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [params, slug, search, offset]);
  return <div className="container mx-auto px-4 py-8"><h1 className="mb-6 text-3xl font-bold">{params ? sellers[0]?.name || 'Shop' : 'Shops'}</h1>
    {!params && <form className="mb-6 flex max-w-xl gap-2" onSubmit={event => { event.preventDefault(); setOffset(0); setSearch(query.trim()); }}><Input aria-label="Search shops" placeholder="Search shops..." maxLength={120} value={query} onChange={event => setQuery(event.target.value)} /><Button type="submit">Search</Button></form>}
    {loading ? <p>Loading...</p> : error ? <p role="alert" className="text-red-700">{error}</p> : !sellers.length ? <p>Không tìm thấy cửa hàng.</p> : params ? <>{sellers[0].banner && <div className="relative mb-4 h-48 overflow-hidden rounded-xl bg-gray-100"><Image src={sellers[0].banner} alt="" fill unoptimized sizes="100vw" className="object-cover" /></div>}{sellers[0].logo && <Image src={sellers[0].logo} alt="" width={80} height={80} unoptimized className="mb-4 h-20 w-20 rounded-full object-cover" />}<p className="text-gray-600">{sellers[0].description}</p><CommerceCatalog sellerId={sellers[0].id} /></> : <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{sellers.map(seller => <Card key={seller.id}><CardContent className="p-6">{seller.logo && <Image src={seller.logo} alt="" width={64} height={64} unoptimized className="mb-4 h-16 w-16 rounded-full object-cover" />}<h2 className="text-lg font-semibold"><Link className="hover:underline" href={`/marketplace/shops/${encodeURIComponent(seller.handle)}`}>{seller.name}</Link></h2><p className="mt-2 text-sm text-gray-600">{seller.description}</p></CardContent></Card>)}</div>}
    {!params && <div className="mt-6 flex gap-2"><Button variant="outline" disabled={loading || offset === 0} onClick={() => setOffset(Math.max(0, offset - 20))}>Previous</Button><Button variant="outline" disabled={loading || offset + sellers.length >= count} onClick={() => setOffset(offset + 20)}>Next</Button></div>}
  </div>;
}
