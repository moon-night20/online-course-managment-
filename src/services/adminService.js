import { supabase } from '../lib/supabase'

export async function listAccounts(roleFilter) {
  if (!supabase) throw new Error('Supabase is not configured.')
  let query = supabase
    .from('profiles')
    .select('id, full_name, role, account_status, created_at')
    .order('created_at', { ascending: false })
  if (roleFilter) query = query.eq('role', roleFilter)
  const { data, error } = await query
  if (error) throw error
  return data
}

export async function updateAccountAccess(userId, role, status) {
  if (!supabase) throw new Error('Supabase is not configured.')
  const { error } = await supabase.rpc('admin_set_user_access', {
    target_user_id: userId,
    new_role: role,
    new_status: status,
  })
  if (error) throw error
}
