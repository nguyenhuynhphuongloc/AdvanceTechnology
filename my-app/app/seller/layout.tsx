'use client';

import { useSellerAuth } from '@/lib/seller/auth-context';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { StoreIcon } from '@/components/marketplace/MarketplaceUI';
import { fetchMyShop } from '@/lib/seller/shop-api';
import type { Shop } from '@/lib/seller/shop-api';
import { SellerAuthProvider } from '@/lib/seller/auth-context';
import { commerceMode } from '@/lib/commerce/config';
import CommerceBoundary from '@/components/commerce/CommerceBoundary';

function SellerShell({ children }: { children: React.ReactNode }) {
    const { user, token, logout, isLoading, memberships, selectedSeller, changeSeller, authError } = useSellerAuth();
    const router = useRouter();
    const pathname = usePathname();
    const [shop, setShop] = useState<Shop | null>(null);
    const [shopLoading, setShopLoading] = useState(true);
    const [sellerError, setSellerError] = useState('');

    const isAuthPage = pathname === '/seller/login' || pathname === '/seller/register';

    useEffect(() => {
        if (isAuthPage || isLoading || authError) return;
        if (!user || !token) {
            router.push('/seller/login');
        } else if (user.role !== 'seller' && user.role !== 'admin') {
            // Customer or unknown role — redirect to home (not seller center)
            router.push('/');
        }
    }, [user, token, router, isAuthPage, isLoading, authError]);

    useEffect(() => {
        if (commerceMode) { setShopLoading(false); return; }
        if (!user || !token) return;
        setShopLoading(true);
        fetchMyShop()
            .then((s) => { setShop(s); setShopLoading(false); })
            .catch(() => { setShop(null); setShopLoading(false); });
    }, [user, token]);

    const navItems = [
        { href: '/seller/dashboard', label: 'Dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
        { href: '/seller/shop', label: 'My Shop', icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4' },
        { href: '/seller/products', label: 'Products', icon: 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4' },
        { href: '/seller/categories', label: 'Categories', icon: 'M4 6h16M4 10h16M4 14h16M4 18h16' },
        { href: '/seller/inventory', label: 'Inventory', icon: 'M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4' },
        { href: '/seller/orders', label: 'Orders', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01' },
        ...(commerceMode ? [{ href: '/seller/reviews', label: 'Reviews', icon: 'M5 5h14v14H5z' }, { href: '/seller/promotions', label: 'Promotions', icon: 'M4 7V4h3l12 12-3 3L4 7z' }] : []),
        { href: '/seller/profile', label: 'Profile', icon: 'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z' },
    ];

    if (isAuthPage) {
        return <>{children}</>;
    }

    if (authError) return <p role="alert" className="p-8">{authError}</p>;

    if (isLoading || !user || !token) {
        return (
            <div className="flex h-screen w-full items-center justify-center bg-white">
                <div className="h-10 w-10 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    const shopStatusColor = (status: string) => {
        switch (status) {
            case 'approved': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
            case 'pending': return 'bg-amber-100 text-amber-700 border-amber-200';
            case 'rejected': return 'bg-red-100 text-red-700 border-red-200';
            case 'suspended': return 'bg-gray-100 text-gray-700 border-gray-200';
            default: return 'bg-gray-100 text-gray-700 border-gray-200';
        }
    };

    const shopStatusLabel = (status: string) => {
        switch (status) {
            case 'approved': return 'Đã duyệt';
            case 'pending': return 'Chờ duyệt';
            case 'rejected': return 'Từ chối';
            case 'suspended': return 'Tạm ngưng';
            default: return status;
        }
    };

    return (
        <div className="seller-shell flex min-h-screen font-sans">
            {/* Sidebar */}
            <aside className="hidden lg:flex w-64 flex-shrink-0 flex-col border-r border-gray-200 bg-white sticky top-0 h-screen overflow-y-auto">
                {/* Logo */}
                <div className="p-6 border-b border-gray-200">
                    <Link href="/seller/dashboard" className="flex items-center gap-3 group">
                        <StoreIcon className="h-8 w-8 shrink-0 text-blue-600" />
                        <div><span className="block font-bold text-lg text-gray-900">Seller Center</span><p className="text-xs text-gray-500">Manage your shop</p></div>
                    </Link>
                </div>

                {/* Shop status */}
                {shopLoading ? (
                    <div className="px-5 py-3 border-b border-gray-100">
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Shop</p>
                        <div className="h-4 w-24 bg-gray-200 rounded animate-pulse" />
                    </div>
                ) : shop ? (
                    <div className="px-5 py-3 border-b border-gray-100">
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Shop</p>
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-gray-900 truncate">{shop.name}</span>
                            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border flex-shrink-0 ${shopStatusColor(shop.status)}`}>
                                {shopStatusLabel(shop.status)}
                            </span>
                        </div>
                    </div>
                ) : (
                    <div className="px-5 py-3 border-b border-gray-100">
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Shop</p>
                        <Link href="/seller/shop" className="text-xs text-blue-600 font-semibold hover:underline">
                            + Setup your shop
                        </Link>
                    </div>
                )}

                {/* Nav */}
                <nav aria-label="Seller navigation" className="flex-1 p-4 space-y-1">
                    {navItems.map((item) => {
                        const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={`flex items-center gap-3 px-4 py-3 rounded-lg text-base font-normal transition-all ${
                                    isActive
                                        ? 'bg-blue-50 text-blue-700 font-medium'
                                        : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                                }`}
                            >
                                <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" d={item.icon} />
                                </svg>
                                {item.label}
                            </Link>
                        );
                    })}
                </nav>

                {/* User */}
                <div className="p-4 border-t border-gray-100">
                    <div className="flex items-center gap-3 mb-3">
                        <div className="h-9 w-9 bg-blue-100 rounded-full flex items-center justify-center font-bold text-sm text-blue-600 flex-shrink-0">
                            {user.email.charAt(0).toUpperCase() || 'S'}
                        </div>
                        <div className="overflow-hidden min-w-0">
                            <p className="text-sm font-bold text-gray-900 truncate">{user.email}</p>
                            <p className="text-xs text-gray-400 capitalize">{user.role}</p>
                        </div>
                    </div>
                    <button
                        onClick={logout}
                        className="w-full flex items-center justify-center gap-2 rounded-xl bg-gray-100 border border-gray-200 py-2.5 text-xs font-semibold text-gray-600 hover:bg-gray-200 hover:text-gray-900 transition-all"
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                        </svg>
                        Sign Out
                    </button>
                </div>
            </aside>

            {/* Main */}
            <div className="flex-1 min-w-0 flex flex-col">
                {/* Top header */}
                <header className="sticky top-0 z-30 bg-white border-b border-gray-200 px-4 py-3 lg:px-8 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        {/* Mobile logo */}
                        <Link href="/seller/dashboard" className="lg:hidden flex items-center gap-2">
                            <StoreIcon className="h-8 w-8 text-blue-600" />
                            <span className="text-sm font-bold text-gray-900">Seller Center</span>
                        </Link>
                        {shop && (
                            <span className="hidden sm:flex items-center gap-2 text-sm text-gray-500">
                                <span className="font-semibold text-gray-900">{shop.name}</span>
                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border ${shopStatusColor(shop.status)}`}>
                                    {shopStatusLabel(shop.status)}
                                </span>
                            </span>
                        )}
                    </div>
                    <div className="flex items-center gap-3">
                        <Link href="/" className="text-xs text-gray-400 hover:text-gray-600 transition-colors hidden sm:block">
                            ← Storefront
                        </Link>
                        <button
                            onClick={logout}
                            className="flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-all"
                        >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                            </svg>
                            Sign Out
                        </button>
                    </div>
                </header>

                {/* Mobile nav tabs */}
                <nav className="lg:hidden flex gap-1 overflow-x-auto border-b border-gray-200 bg-white px-3 py-2">
                    {navItems.map((item) => {
                        const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={`whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition-all ${
                                    isActive ? 'bg-blue-50 text-blue-700 font-medium' : 'text-gray-500 hover:bg-gray-100 hover:text-gray-800'
                                }`}
                            >
                                {item.label}
                            </Link>
                        );
                    })}
                </nav>

                <main className="flex-1 min-w-0 p-4 lg:p-8">
                    {commerceMode && <div className="mb-4 rounded border bg-white p-4">{memberships.length === 0 ? 'Tài khoản chưa có seller; onboarding đang được tích hợp.' : <label>Seller: <select value={selectedSeller || ''} onChange={event => { if (event.target.value) { setSellerError(''); void changeSeller(event.target.value).catch(error => setSellerError(error.message)); } }}><option value="">Chọn seller</option>{memberships.map(m => <option key={m.seller_id} value={m.seller_id}>{m.seller.name} ({m.seller.status})</option>)}</select></label>}{sellerError && <p role="alert">{sellerError}</p>}</div>}
                    <CommerceBoundary allowed={['/seller/profile', '/seller/shop', '/seller/products', '/seller/products/new', '/seller/offers/new', '/seller/inventory', '/seller/orders', '/seller/reviews', '/seller/promotions']}>{(!commerceMode || selectedSeller) && <div key={commerceMode ? selectedSeller : 'legacy'}>{children}</div>}</CommerceBoundary>
                </main>
            </div>
        </div>
    );
}

export default function SellerLayout({ children }: { children: React.ReactNode }) {
    return (
        <SellerAuthProvider>
            <SellerShell>{children}</SellerShell>
        </SellerAuthProvider>
    );
}
