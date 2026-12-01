# Star Roster setup

This guide deploys the app for a small team. You need a Supabase project, a Resend API key and verified sender domain, and a Cloudflare Pages or Netlify site.

## 1. Database and Auth

1. Create a Supabase project and save its database password.
2. In the Supabase SQL Editor, run all of [schema.sql](schema.sql).
3. In Authentication settings, enable email confirmation and set the minimum password length to 12. Enable leaked-password protection if it is available on your plan.
4. In Authentication > URL Configuration, set the Site URL to your production site and add the site URL to Redirect URLs.

## 2. Edge Functions

Install the Supabase CLI using the [official installation guide](https://supabase.com/docs/guides/local-development/cli/getting-started). The checked-in `supabase/config.jsonc` sets JWT verification off only for `login`; that function accepts a username before a user has a session. `notify-open-shift` keeps gateway JWT verification enabled and also checks the user's role and the shift's owner.

Run these commands from this `roster-supabase` folder:

```sh
supabase login
supabase link --project-ref YOUR-PROJECT-REF
supabase secrets set RESEND_API_KEY=re_xxx 'FROM_EMAIL=Roster <hello@yourdomain.com>' SITE_URL=https://your-site.example SITE_ORIGIN=https://your-site.example
supabase functions deploy login
supabase functions deploy notify-open-shift
```

The current Supabase CLI asks you to confirm hosted changes. Check the target project before confirming each deployment or secrets update. Keep `SUPABASE_SERVICE_ROLE_KEY` in Supabase's server-side function environment only; never add it to the website.

## 3. Website

1. In `index.html`, replace `SUPABASE_URL` and `SUPABASE_ANON_KEY` with the project URL and public anon key from Supabase Project Settings > API. The anon key is designed to be public; database policies protect the data.
2. Deploy `index.html` and `_headers` to Cloudflare Pages or Netlify. Set the publish directory to this `roster-supabase` folder. Add your production domain, for example `roster.yourdomain.com`.

## 4. First admin

Create an account on the site and confirm its email. In the SQL Editor, approve that account as the first admin, using the username shown on the waiting screen:

```sql
update public.profiles
set role = 'admin', status = 'approved'
where username = 'kkumar';
```

Replace `kkumar` with your actual username, then sign in again.

## 5. Security checks

Before sharing the site, follow [SECURITY_CHECKS.md](SECURITY_CHECKS.md) with separate pending, approved-member, and admin accounts. These checks exercise the database policies as well as the visible screens.

## Notes

- Supabase Auth stores and verifies passwords; this site never stores password values.
- Username sign-in looks up the matching email inside the `login` Edge Function; profile rows do not include email addresses.
- Open-shift notices use Resend idempotency keys. Repeated requests for the same shift and batch reuse the same key, so Resend suppresses duplicates within its documented 24-hour retention window. A new request after that window can send again.
- Rotate the Supabase service-role key or Resend key immediately if either is exposed.
