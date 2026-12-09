import CommerceProductDetail from '@/components/commerce/CommerceProductDetail';
export default function Page({ params }: { params: Promise<{ slug: string }> }) { return <CommerceProductDetail params={params} />; }
