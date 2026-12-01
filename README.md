# Star Roster

A private, mobile-first staff roster for a small team working across Hobart and ERT. Staff create an account, confirm their email, and wait for an admin to approve access. The database enforces access rules, so roster data is protected even when someone bypasses the website.

## What it does

- Approved staff can view week and month rosters, see their own shifts, and set weekly availability and shift limits.
- Hobart uses Early (06:30–15:00), Late (14:30–23:00), and Night (22:30–07:00) shifts. ERT supports custom start and end times.
- Staff can offload an assigned shift to the open roster. Other staff can volunteer, and an admin confirms the assignment.
- Admins approve accounts, add and assign shifts, post open shifts, and manage staff types and availability.
- Shift suggestions consider availability, weekly limits, current workload, and whether permanent staff are below their stated minimum.

The site is built as a single-page HTML app with Supabase Auth and Postgres. Resend sends open-shift email notifications. Hosting is intended for Cloudflare Pages or Netlify.

## Setup

Follow the [deployment and setup guide](roster-supabase/README.md). It covers Supabase, email, hosting, and the first admin. The application and database security checks are in [roster-supabase/SECURITY_CHECKS.md](roster-supabase/SECURITY_CHECKS.md).

## Not built yet

Direct swaps between two named staff members, leave requests, live updates, configurable rest-time rules, payroll exports, and a fixed ERT shift-time list are not implemented.
