# Star Roster security checks

Run these checks against a non-production Supabase project before sharing the site. Use separate accounts for the pending member, approved member, and admin. In the browser console, `sb` is the Supabase client created by the app.

## Pending account isolation

1. Sign up a fresh account and confirm its email, but leave it pending in `profiles`.
2. Sign in. It should show only the waiting-for-approval screen.
3. In the console run:

   ```js
   await sb.from('shifts').select('*')
   await sb.from('claims').select('*')
   await sb.from('profiles').select('*')
   ```

   The shifts and claims results should be empty; the profile result should contain only the signed-in user's own row. The app must not reveal roster data.

## Approved member permissions

1. Approve the test account, sign out, and sign in again.
2. Confirm it can view shifts and approved staff, and can save its own availability.
3. Try to read another member's availability:

   ```js
   await sb.from('availability').select('*').neq('user_id', (await sb.auth.getUser()).data.user.id)
   ```

   The result should be empty.
4. Try to promote the account and to insert, change, or delete a shift:

   ```js
   const { data: userData } = await sb.auth.getUser()
   await sb.from('profiles').update({ role: 'admin' }).eq('id', userData.user.id).select()
   await sb.from('shifts').insert({ team: 'Hobart', date: '2030-01-01', start_time: '06:30', end_time: '15:00' }).select()
   ```

   These attempts must not change a row. Updates and deletes should likewise affect zero rows or return a permission error.

5. As an approved member, claim an open shift and then withdraw the claim. Confirm the roster reflects each action.
6. Try to invoke `notify-open-shift` for a shift offered by a different member. It must return a permission error.

## Admin permissions

1. Confirm the admin can approve and decline accounts, add and delete shifts, assign an open shift, change staff type, and remove a member.
2. Confirm the admin can view member availability and weekly limits.
3. Try to change an admin-only field while signed in as a regular member. It must not change.

## Authentication and email

1. Try an incorrect password repeatedly with the test account. Confirm Supabase Auth applies its configured rate limits in the UI or Auth logs; do not assume a particular threshold.
2. Offload a test shift and request the same open-shift email twice within 24 hours. Resend should return the original result for the duplicate idempotency key, and staff should receive only one copy per batch.
3. Check that an unapproved account receives no roster email and that no email address or service-role key is present in the browser's network requests or page source.

Record the date, project used, accounts/roles tested, and any failures. Repeat these checks after changes to `schema.sql`, `supabase/config.jsonc`, auth, or either Edge Function.
