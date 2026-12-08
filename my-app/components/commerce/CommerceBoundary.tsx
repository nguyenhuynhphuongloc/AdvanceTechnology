'use client';
import { usePathname } from 'next/navigation';
import { commerceMode } from '@/lib/commerce/config';

export default function CommerceBoundary({ children, allowed }: { children: React.ReactNode; allowed: string[] }) {
  const pathname = usePathname();
  const productDetail = /^\/marketplace\/(products|shops)\/[a-z0-9][a-z0-9-]*$/.test(pathname);
  const sellerProductEdit = /^\/seller\/products\/edit\/prod_[a-zA-Z0-9]+$/.test(pathname);
  if (commerceMode && !allowed.includes(pathname) && !productDetail && !sellerProductEdit) return <div className="mx-auto max-w-4xl px-6 py-12"><h1 className="text-2xl font-semibold">Chức năng đang được tích hợp</h1><p className="mt-3 text-gray-600">Trang này chưa hỗ trợ commerce backend. Vui lòng quay lại sau.</p></div>;
  return <>{children}</>;
}
