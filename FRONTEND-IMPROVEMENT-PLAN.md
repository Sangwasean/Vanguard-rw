# Vanguard frontend improvement plan

## 1. Entry and setup

- Lead with one sports image and one action. Keep the public event examples labeled and move the demo role switcher to the footer.
- Keep the public navigation and footer on the home page. Give account pages a dedicated two-panel layout with a home link.
- Keep Vanguard's pitch green, deep green, gold, chalk, and ink. Use Bricolage Grotesque for headings and Figtree for forms. Pitch markings carry the sports identity on the sign-in panel.
- Collect first and last name, email, mobile number, and optional gender at registration. Verify email before onboarding. Save the user's purpose without granting staff permissions.
- Put setup progress on the left and the active form on the right, following the layout reference in Melo. Show the current step above the form on mobile.

## 2. Athlete creation

- Use a private date of birth with direct month and year navigation. Use Rwanda's province, district, and sector hierarchy from the Intare location dataset, with the existing Vanguard display names for provinces.
- Keep sport, position, dominant side, and playing experience in the profile form. Remove competitive stats and measured performance from this form, including values from older browser drafts.
- Save one private, editable athlete draft per signed-in account. Defer publishing, identity uploads, and guardian verification until those workflows have access rules and private storage.

## 3. Product integration

- Add publishable athlete profiles and approved guardian links to PostgreSQL. Enforce who can publish or update a profile.
- Give authorized coaches, club statisticians, and event officials a separate results form. Scope their access to the roster or event. Store the source, date, and correction history for every result.
- Connect discovery, invitations, and conversations to the server. Require guardian approval before opening contact about a minor.
- Review the remaining dashboard, events, and inbox screens against the same form, navigation, and copy patterns as they move off demo data.

## Acceptance checks

- Auth pages share one layout, work on narrow screens, and preserve sign-in, verification, and reset behavior.
- New accounts retain the submitted details and onboarding choice after signing in again.
- Changing a province or district clears its child selections. All districts have sector options.
- The date picker supports keyboard entry, month/year jumps, and date limits. Athlete creation provides a clear draft outcome.
- No athlete or guardian can enter competitive results through the profile wizard.

The JSON snapshots in Laravel and Next.js contain Intare's 5 provinces, 30 districts, and 416 sectors. Update both copies from the same source so input options and server validation agree.

## Homepage image

The homepage uses `frontend/public/community-pitch.webp`, generated with the built-in image tool using this prompt.

> Create one photorealistic editorial sports photograph for the large LANDSCAPE 4:3 hero image on the home page of Vanguard, a Rwandan youth sports portfolio project. Candid wide view at a community football pitch in Kigali, Rwanda, with three young adult Black Rwandan footballers in natural practice movement in the middle-right of frame; one in a dark forest-green shirt controls a football, teammates in white and muted ochre training gear. Everyday local pitch, distant Kigali hills and modest houses, a weathered white touchline, late-afternoon soft side light, greens and warm dusty neutrals. Shot from touchline height, wider 35mm sports documentary composition with room around people, realistic anatomy, grain kept subtle, not a posed studio shot, no glamour, no audience, no branding, no visible jersey logos, no words or graphics. Make it feel like an ordinary, specific training session, not a stock photograph.
