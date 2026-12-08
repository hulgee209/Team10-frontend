import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as authApi from '@/api/auth';
import { getMe } from '@/api/users';
import { ApiError, getToken, setToken, setUnauthorizedHandler, TOKEN_KEY } from '@/api/client';
import { qk } from '@/api/queryKeys';
import type { AuthResult, User } from '@/api/types';
import { useToast } from '@/components/ui/toast-context';
import { AuthContext, type AuthState } from './auth-context';

/**
 * - token `localStorage`-д (`token` түлхүүрээр);
 * - апп эхлэхэд token байвал `GET /users/me` дуудна;
 * - ямар ч хүсэлт 401 авбал (token хугацаа дууссан, 7 хоног) гаргаад `/login` руу шилжүүлнэ.
 *
 * Router дотор байрлана (`useNavigate` хэрэгтэй).
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [token, setTokenState] = useState<string | null>(getToken);

  const me = useQuery({
    queryKey: qk.me,
    queryFn: getMe,
    enabled: !!token,
    staleTime: Infinity,
    // 4xx бол дахин оролдохгүй; сүлжээ / 5xx (сервер асаж байх үе) бол хэд хэдэн удаа.
    retry: (count, err) => !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 5,
    retryDelay: 5000,
  });

  const clearSession = useCallback(() => {
    setToken(null);
    setTokenState(null);
    // Хэрэглэгчийн өгөгдөл (хадгалсан зарлал, чат…) өөр хэрэглэгчид харагдахгүйн тулд.
    queryClient.removeQueries({ predicate: (q) => !isPublicLookup(q.queryKey) });
  }, [queryClient]);

  // 401 handler: client.ts нь token-ийг аль хэдийн устгасан.
  const locationRef = useRef(location);
  useEffect(() => {
    locationRef.current = location;
  }, [location]);
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession();
      toast.info('Нэвтрэх хугацаа дууссан. Дахин нэвтэрнэ үү.');
      const from = locationRef.current;
      if (from.pathname !== '/login') {
        navigate('/login', { replace: true, state: { from } });
      }
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession, navigate, toast]);

  // Өөр tab дээр нэвтэрсэн / гарсан бол энд ч мөн адил.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== TOKEN_KEY) return;
      if (!e.newValue) clearSession();
      else {
        setTokenState(e.newValue);
        void queryClient.invalidateQueries({ queryKey: qk.me });
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [clearSession, queryClient]);

  const startSession = useCallback(
    (res: AuthResult) => {
      // Өмнөх хэрэглэгчийн cache үлдэхгүй.
      queryClient.removeQueries({ predicate: (q) => !isPublicLookup(q.queryKey) });
      setToken(res.accessToken);
      queryClient.setQueryData(qk.me, res.user);
      setTokenState(res.accessToken);
      return res.user;
    },
    [queryClient],
  );

  const value = useMemo<AuthState>(
    () => ({
      user: token && me.data?.emailVerifiedAt ? me.data : null,
      pendingUser: token && me.data && !me.data.emailVerifiedAt ? me.data : null,
      loading: !!token && me.isPending,
      login: async (input) => startSession(await authApi.login(input)),
      register: async (input) => startSession(await authApi.register(input)),
      logout: clearSession,
      setUser: (user: User) => queryClient.setQueryData(qk.me, user),
    }),
    [token, me.data, me.isPending, startSession, clearSession, queryClient],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Дүүрэг, тохижилт зэрэг хэрэглэгчээс хамаарахгүй cache-ийг гарах үед үлдээнэ. */
function isPublicLookup(key: readonly unknown[]) {
  return key[0] === qk.districts[0] || key[0] === qk.amenities[0];
}
