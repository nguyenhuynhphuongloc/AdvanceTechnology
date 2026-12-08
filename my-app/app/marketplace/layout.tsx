import type { Metadata } from 'next';
import { MarketplaceHeader } from '@/components/marketplace/MarketplaceHeader';
import { MarketplaceFooter } from '@/components/marketplace/MarketplaceFooter';
import CommerceBoundary from '@/components/commerce/CommerceBoundary';

export const metadata: Metadata = {
  title: 'Marketplace | Advance Technology',
  description: 'Browse products and shops on the Advance Technology Marketplace.',
};

export default function MarketplaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="marketplace-shell flex min-h-screen flex-col bg-white text-gray-950">
      <MarketplaceHeader />
      <main className="flex-1">
        <CommerceBoundary allowed={['/marketplace', '/marketplace/login', '/marketplace/register', '/marketplace/profile', '/marketplace/products', '/marketplace/shops', '/marketplace/orders', '/marketplace/addresses', '/marketplace/cart', '/marketplace/checkout']}>{children}</CommerceBoundary>
      </main>
      <MarketplaceFooter />
    </div>
  );
}
