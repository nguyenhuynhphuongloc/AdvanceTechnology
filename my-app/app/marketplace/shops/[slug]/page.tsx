import CommerceShops from '@/components/commerce/CommerceShops';
export default function Page({ params }: { params: Promise<{ slug: string }> }) { return <CommerceShops params={params} />; }
