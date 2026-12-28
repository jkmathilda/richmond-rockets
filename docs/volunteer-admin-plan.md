# Volunteer sign-up and admin: the plan

A lightweight site on free services. The volunteer and admin pages are previews for now: they save only in your own browser and send no email.

## Main rule: no programming to maintain it

Everything that changes in a normal season is edited in the admin, with plain forms. Nobody edits files or code.

- **In the admin now (preview):** newsletters, volunteer opportunities and sign-ups, new skaters (Skater Intake Form), practice schedule.
- **To add:** fees and registration, board and coaches, sponsors, upcoming meets, contact details, documents (PDF), and photo upload. Also undo or delete.
- **To write:** a two-page guide with pictures, including a "new season checklist".
- **Still needs technical help:** changing the design, adding a new kind of page, or a fault in the services.

## Set-up: US$0 a month

| Service | Does | Free limit |
| --- | --- | --- |
| [Cloudflare](https://developers.cloudflare.com/workers/platform/pricing/) | Hosts the site, the [database](https://developers.cloudflare.com/d1/platform/limits/) and the director's [login](https://www.cloudflare.com/plans/zero-trust-services/) | 100,000 requests a day, 500 MB database, logins for under 50 people |
| [Resend](https://resend.com/pricing) | Sends the emails | 100 a day, 3,000 a month |

Read on 26 December 2026. Past a free daily limit, that service stops until the next day; it does not start charging. The database can be restored to any minute of the last 7 days.

## How it works

- **Volunteers** pick a shift, fill in the form and get an email: confirmed or waitlisted, with a link to cancel. No account.
- **If someone cancels**, the next person on the waitlist is confirmed and emailed, until the day before the shift.
- **New skaters** fill in the Skater Intake Form and join the trial waitlist. The director or Registrar contacts them; no automatic invitation.
- **The director** is the only person who can log in. They edit newsletters, volunteer opportunities and the practice schedule, and see who signed up.
- **Newsletters and schedule**: publishing rebuilds the site. The schedule shows on `/practices/` and Programs. New newsletters appear under News; the imported posts stay as they are.
- **Volunteer spots** are read live.

## Privacy

- Names and contact details are seen only by the director, and cleared out once a season's hours are settled.
- They may be stored in the US: Cloudflare cannot promise Canada, and Resend stores email records in the US. Add a line to the club's Privacy Policy.
- The skater's name is optional on volunteer sign-ups and stays out of emails.
- Intake forms hold children's names and dates of birth. Delete them in the admin once a family has joined or stopped.

## Steps

1. Add the missing admin forms above.
2. Put the site on Cloudflare, with the director's login. Needs access to the `richmondrockets.org` domain settings.
3. Turn on the intake form, volunteer sign-up and emails, after a trial with a few parents.
4. The director updates the site alone for a few weeks, using only the guide. Fix whatever was unclear.

Before step 2, shrink two files over Cloudflare's 25 MiB limit: `April 2016 Newsletter.pdf` (62 MiB) and `bcst-2022-clip.mp4` (25.1 MiB).

The draft database is in [`schema.sql`](schema.sql).
