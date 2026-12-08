import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import {
  ADMIN_LOGIN_PATH,
  ADMIN_SESSION_COOKIE,
} from "@/lib/admin/constants";
import { isMockFrontendEnabled } from "@/lib/mock-mode";
import { commerceMode, cookieName } from "@/lib/commerce/config";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (commerceMode) {
    const actor = pathname.startsWith('/admin') ? 'user' : pathname.startsWith('/seller') ? 'member' : 'customer';
    const protectedPath = pathname.startsWith('/admin') ? pathname !== '/admin/login' : pathname.startsWith('/seller') ? !['/seller/login', '/seller/register'].includes(pathname) : ['/marketplace/profile', '/marketplace/orders', '/marketplace/addresses', '/marketplace/cart', '/marketplace/checkout'].includes(pathname);
    if (protectedPath && !request.cookies.get(cookieName(actor))?.value) {
      const login = actor === 'user' ? '/admin/login' : actor === 'member' ? '/seller/login' : '/marketplace/login';
      const url = new URL(login, request.url);
      if (actor !== 'member') url.searchParams.set(actor === 'user' ? 'redirect' : 'next', pathname);
      return NextResponse.redirect(url);
    }
    const allowed = actor === 'user'
      ? ['/admin/login', '/admin/profile', '/admin/sellers', '/admin/commissions', '/admin/products', '/admin/product-approvals', '/admin/orders', '/admin/reviews', '/admin/promotions', '/admin/pending']
      : actor === 'member'
        ? ['/seller/login', '/seller/register', '/seller/profile', '/seller/shop', '/seller/products', '/seller/products/new', '/seller/offers/new', '/seller/inventory', '/seller/orders', '/seller/reviews', '/seller/promotions', '/seller/pending']
        : ['/marketplace', '/marketplace/login', '/marketplace/register', '/marketplace/profile', '/marketplace/products', '/marketplace/shops', '/marketplace/orders', '/marketplace/addresses', '/marketplace/cart', '/marketplace/checkout', '/marketplace/pending'];
    const productDetail = actor === 'customer' && /^\/marketplace\/(products|shops)\/[a-z0-9][a-z0-9-]*$/.test(pathname);
    const sellerProductEdit = actor === 'member' && /^\/seller\/products\/edit\/prod_[a-zA-Z0-9]+$/.test(pathname);
    if (!allowed.includes(pathname) && !productDetail && !sellerProductEdit) {
      const pending = actor === 'user' ? '/admin/pending' : actor === 'member' ? '/seller/pending' : '/marketplace/pending';
      return NextResponse.rewrite(new URL(pending, request.url));
    }
    return NextResponse.next();
  }

  if (isMockFrontendEnabled()) {
    return NextResponse.next();
  }

  if (!pathname.startsWith("/admin")) {
    return NextResponse.next();
  }

  if (pathname === ADMIN_LOGIN_PATH) {
    return NextResponse.next();
  }

  const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  if (!token) {
    const loginUrl = new URL(ADMIN_LOGIN_PATH, request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/seller/:path*", "/marketplace/:path*"],
};
