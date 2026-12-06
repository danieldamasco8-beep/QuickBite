-- Allow customers to cancel their own order only while status is still 'confirmed'
drop policy if exists "Users can cancel their own confirmed orders" on public.orders;
create policy "Users can cancel their own confirmed orders"
  on public.orders
  for update
  to authenticated
  using (auth.uid() = user_id and status = 'confirmed')
  with check (auth.uid() = user_id and status = 'cancelled');
