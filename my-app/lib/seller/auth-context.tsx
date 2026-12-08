'use client';

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react';
import {
  loginSeller,
  registerSeller,
  saveSellerSession,
  clearSellerSession,
  getUser,
  getToken,
  isSellerLoggedIn,
  isSellerRole,
  type SellerUser,
} from './auth-api';
import { commerceMode } from '@/lib/commerce/config';
import { CommerceError, getSession, login as commerceLogin, logout as commerceLogout, selectSeller, type Membership, type Session } from '@/lib/commerce/client';

type SellerAuthContextType = {
  user: SellerUser | null;
  token: string | null;
  isLoading: boolean;
  isLoggedIn: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (
    email: string,
    password: string,
    fullName?: string,
  ) => Promise<void>;
  logout: () => void;
  isSeller: boolean;
  memberships: Membership[];
  selectedSeller: string | null;
  changeSeller: (id: string) => Promise<void>;
  authError: string;
};

const SellerAuthContext = createContext<SellerAuthContextType | null>(null);

export function SellerAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SellerUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const [selectedSeller, setSelectedSeller] = useState<string | null>(null);
  const [authError, setAuthError] = useState('');
  const applyCommerceSession = useCallback((session: Session) => {
    setAuthError('');
    setUser(session.user); setToken('commerce-session');
    setMemberships(session.memberships || []); setSelectedSeller(session.selectedSeller || null);
  }, []);

  // Rehydrate from localStorage on mount
  useEffect(() => {
    if (commerceMode) {
      getSession('member').then(applyCommerceSession).catch(error => { if (!(error instanceof CommerceError) || error.status !== 401) setAuthError(error.message || 'Không thể kiểm tra phiên seller'); }).finally(() => setIsLoading(false));
      return;
    }
    if (isSellerLoggedIn()) {
      const storedUser = getUser();
      const storedToken = getToken();
      setUser(storedUser);
      setToken(storedToken);
    }
    setIsLoading(false);
  }, [applyCommerceSession]);

  const login = useCallback(async (email: string, password: string) => {
    if (commerceMode) { applyCommerceSession(await commerceLogin('member', email, password)); return; }
    const result = await loginSeller(email, password);
    saveSellerSession(result.token, result.user);
    setToken(result.token);
    setUser(result.user);
  }, [applyCommerceSession]);

  const register = useCallback(
    async (email: string, password: string, fullName?: string) => {
      if (commerceMode) throw new Error('Seller onboarding đang được tích hợp trong M03.');
      const result = await registerSeller({
        email,
        password,
        fullName,
        role: 'seller',
      });
      saveSellerSession(result.token, result.user);
      setToken(result.token);
      setUser(result.user);
    },
    [],
  );

  const logout = useCallback(async () => {
    if (commerceMode) await commerceLogout('member');
    else {
    clearSellerSession();
    }
    setUser(null);
    setToken(null);
    setMemberships([]); setSelectedSeller(null);
    setAuthError('');
  }, []);

  const changeSeller = useCallback(async (id: string) => {
    setSelectedSeller(null);
    try { applyCommerceSession(await selectSeller(id)); }
    catch (error) { applyCommerceSession(await getSession('member')); throw error; }
  }, [applyCommerceSession]);

  return (
    <SellerAuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isLoggedIn: user !== null && token !== null,
        login,
        register,
        logout,
        isSeller: isSellerRole(user),
        memberships, selectedSeller, changeSeller,
        authError,
      }}
    >
      {children}
    </SellerAuthContext.Provider>
  );
}

export function useSellerAuth() {
  const ctx = useContext(SellerAuthContext);
  if (!ctx) {
    throw new Error('useSellerAuth must be used inside SellerAuthProvider');
  }
  return ctx;
}
