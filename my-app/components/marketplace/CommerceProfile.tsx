'use client';
import { useEffect, useState } from 'react';
import { getSession, type CommerceUser } from '@/lib/commerce/client';
import { Button, Card, CardContent, CardHeader, CardTitle, CartIcon, MailIcon, MapPinIcon, PackageIcon, PhoneIcon, StoreIcon, UserIcon, buttonClassName } from './MarketplaceUI';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CommerceError } from '@/lib/commerce/client';

export default function CommerceProfile() {
  const [user, setUser] = useState<CommerceUser | null>(null);
  const [error, setError] = useState('');
  const router = useRouter();
  useEffect(() => { getSession('customer').then(s => setUser(s.user)).catch(e => { if (e instanceof CommerceError && e.status === 401) router.replace('/marketplace/login?next=%2Fmarketplace%2Fprofile'); else setError(e.message); }); }, [router]);
  const name = user?.name || user?.email || '';
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map(part => part[0].toUpperCase()).join('');
  return <div className="container mx-auto px-4 py-8"><h1 className="mb-6 text-3xl font-bold">My Profile</h1>
    {error ? <p role="alert">{error}</p> : !user ? <p>Loading...</p> : <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2"><Card><CardHeader><CardTitle className="flex items-center gap-2"><UserIcon className="h-5 w-5" />Personal Information</CardTitle></CardHeader>
        <CardContent className="space-y-4"><div className="flex items-center gap-4"><div className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-purple-500 text-2xl font-bold text-white">{initials}</div><h3 className="text-xl font-semibold">{name}</h3></div>
          <div className="grid grid-cols-1 gap-4 pt-4 md:grid-cols-2"><div className="flex items-center gap-3"><MailIcon className="h-5 w-5 text-gray-400" /><div><p className="text-sm text-gray-600">Email</p><p className="font-medium">{user.email}</p></div></div><div className="flex items-center gap-3"><PhoneIcon className="h-5 w-5 text-gray-400" /><div><p className="text-sm text-gray-600">Phone</p><p className="font-medium">{user.phone || 'Not provided'}</p></div></div></div><Button variant="outline" className="mt-4" disabled>Edit Profile</Button>
        </CardContent></Card><Card><CardHeader><CardTitle className="flex items-center justify-between"><span className="flex items-center gap-2"><MapPinIcon className="h-5 w-5" />Saved Addresses</span></CardTitle></CardHeader><CardContent><div className="py-8 text-center"><MapPinIcon className="mx-auto mb-4 h-12 w-12 text-gray-400" /><p className="mb-4 text-gray-600">Manage your saved addresses for faster checkout.</p><Link href="/marketplace/addresses" className={buttonClassName({ variant: 'outline' })}>Manage Addresses</Link></div></CardContent></Card></div>
      <div className="space-y-6"><Card><CardHeader><CardTitle>Quick Actions</CardTitle></CardHeader><CardContent className="space-y-3"><Link href="/marketplace/orders" className={buttonClassName({ variant: 'outline', className: 'w-full justify-start' })}><PackageIcon className="h-4 w-4 mr-2" />My Orders</Link><Link href="/marketplace/cart" className={buttonClassName({ variant: 'outline', className: 'w-full justify-start' })}><CartIcon className="h-4 w-4 mr-2" />Shopping Cart</Link><Link href="/seller" className={buttonClassName({ variant: 'outline', className: 'w-full justify-start' })}><StoreIcon className="h-4 w-4 mr-2" />Seller Center</Link></CardContent></Card><Card><CardHeader><CardTitle>Account Stats</CardTitle></CardHeader><CardContent><p className="text-gray-600">Chức năng đang được tích hợp.</p></CardContent></Card></div>
    </div>}
  </div>;
}
