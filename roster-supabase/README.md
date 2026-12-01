# Team Roster – setup (about an hour)

Needs: a free Supabase account, a Resend API key with a verified sending domain, and Cloudflare Pages / Netlify for hosting.

## 1. Database
1. Supabase > New project. Save the database password somewhere safe.
2. SQL Editor > paste all of `schema.sql` > Run.
3. Authentication > Providers > Email: turn ON "Confirm email". Set minimum password length to 12 (turn on leaked-password protection if your plan has it).
4. Authentication > URL Configuration: set Site URL to your site address and add it to Redirect URLs.

## 2. Functions (needs the Supabase CLI: `npm i -g supabase`)
    supabase login
    supabase link --project-ref YOUR-PROJECT-REF
    supabase secrets set RESEND_API_KEY=re_xxx FROM_EMAIL="Roster <hello@yourdomain.com>" SITE_URL=https://your-site SITE_ORIGIN=https://your-site
    supabase functions deploy login
    supabase functions deploy notify-open-shift
(Run these from this folder; the functions are already in `supabase/functions`.)

## 3. Website
1. In `index.html` replace SUPABASE_URL and SUPABASE_ANON_KEY (Project Settings > API). The anon key is meant to be public. NEVER put the service_role key in the site.
2. Deploy `index.html` and `_headers` to Cloudflare Pages or Netlify. Add your domain, e.g. roster.yourdomain.com.

## 4. First admin
Create your account on the site, confirm the email, then run in SQL Editor:
    update public.profiles set role='admin', status='approved' where username='kkumar';
(use the username shown on your "Waiting for approval" screen). Sign in again.

## 5. Security tests (do these before sharing the link)
- Sign up a second test account. It must see only "Waiting for approval", never any shifts.
- In that test account's browser console run `await sb.from('shifts').select('*')` – it must return an empty list.
- As that test member, try `await sb.from('profiles').update({role:'admin'}).eq('id','<its own id>')` – it must change nothing.
- A member must not be able to see other people's availability, or add/edit/delete shifts.
- Try 10 wrong passwords – Supabase should start rate limiting.

## Notes
- Passwords are hashed and managed by Supabase Auth; the site never stores them.
- Username login goes through the `login` function so emails are never exposed.
- Rotate keys immediately if the service_role key or Resend key ever leaks.
