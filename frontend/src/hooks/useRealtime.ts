import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { io } from 'socket.io-client';
import { useToast } from '@/contexts/ToastContext';
import { getAccessToken } from '@/services/api';
import type { AppNotification } from '@/types';
import { queryKeys } from '@/services/queryKeys';

const SOCKET_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api').replace(/\/api\/?$/, '');

/**
 * Live notifications over Socket.IO. The token is read on every (re)connect,
 * so short-lived access tokens keep working. Polling remains as a fallback.
 */
export function useRealtime(enabled: boolean) {
  const qc = useQueryClient();
  const { notify } = useToast();

  useEffect(() => {
    if (!enabled) return;
    const socket = io(SOCKET_URL, {
      transports: ['websocket'],
      auth: (cb) => cb({ token: getAccessToken() }),
    });
    socket.on('notification', (n: AppNotification) => {
      notify('success', n.title);
      qc.invalidateQueries({ queryKey: queryKeys.notifications });
      qc.invalidateQueries({ queryKey: queryKeys.bookings.all }); // a status change may have happened
    });
    return () => {
      socket.disconnect();
    };
  }, [enabled, qc, notify]);
}
