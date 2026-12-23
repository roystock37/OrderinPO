import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { getCurrentAdminProfile } from '../lib/supabaseService';

export function useAdminAuth() {
  const [admin, setAdmin] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const loadSession = async () => {
      const profile = await getCurrentAdminProfile();
      if (mounted) {
        setAdmin(profile);
        setLoading(false);
      }
    };

    loadSession();

    const { data: listener } = supabase.auth.onAuthStateChange(() => {
      loadSession();
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  return { admin, loading };
}