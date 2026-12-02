import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import type { Database } from '@/integrations/supabase/types';

type AppRole = Database['public']['Enums']['app_role'];

interface UserRole {
  role: AppRole;
  lab_id: string | null;
}

export const useLabContext = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [roles, setRoles] = useState<UserRole[]>([]);
  const [displayName, setDisplayName] = useState('');

  useEffect(() => {
    let mounted = true;

    const run = async () => {
      if (!user) {
        if (mounted) {
          setLoading(false);
          setIsAdmin(false);
          setRoles([]);
          setDisplayName('');
        }
        return;
      }

      setLoading(true);
      const [{ data: admin }, { data: roleRows }, { data: profile }] = await Promise.all([
        supabase.rpc('is_system_admin', { _user_id: user.id }),
        supabase.from('user_roles').select('role, lab_id').eq('user_id', user.id),
        supabase.from('profiles').select('display_name').eq('user_id', user.id).maybeSingle(),
      ]);

      if (!mounted) return;
      setIsAdmin(!!admin);
      setRoles((roleRows as UserRole[]) || []);
      setDisplayName(profile?.display_name || '');
      setLoading(false);
    };

    run();
    return () => {
      mounted = false;
    };
  }, [user]);

  const labIds = useMemo(
    () => Array.from(new Set(roles.map(r => r.lab_id).filter((v): v is string => !!v))),
    [roles],
  );

  const labId = labIds[0] || null;
  const canManageStorage = isAdmin || roles.some(r => !!r.lab_id && r.role === 'lab_manager');

  return {
    loading,
    isAdmin,
    roles,
    labIds,
    labId,
    displayName,
    canManageStorage,
  };
};