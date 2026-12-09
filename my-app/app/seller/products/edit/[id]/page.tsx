import EditProduct from '@/components/commerce/EditProduct';
export default function Page({ params }: { params: Promise<{ id: string }> }) { return <EditProduct params={params} />; }
