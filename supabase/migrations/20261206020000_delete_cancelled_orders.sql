-- Allow customers and admins to delete orders ONLY when status = 'cancelled'
grant delete on table public.orders to authenticated;

drop policy if exists "Users can delete their own cancelled orders" on public.orders;
create policy "Users can delete their own cancelled orders"
  on public.orders
  for delete
  to authenticated
  using (auth.uid() = user_id and status = 'cancelled');

drop policy if exists "Admins can delete cancelled orders" on public.orders;
create policy "Admins can delete cancelled orders"
  on public.orders
  for delete
  to authenticated
  using (public.is_admin() and status = 'cancelled');
