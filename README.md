# Roots investor portal
## First test
Open index.html in a browser and select Investor Portal. The offline example shows a December sample statement. Try $100 each Friday in the calculator. The January example becomes $1,400 and $28. Editing the calculator leaves the statement intact.

## Connect two private test accounts
1. Create a fresh free Supabase project. In the SQL Editor run setup.sql once.
2. Under Authentication → Users create two test email/password accounts and mark their emails confirmed. Use addresses you control. Disable public sign-ups for this private test.
3. Edit the two email addresses in seed.sql, then run it in the SQL Editor. It loads December 2026 fixtures, including four Fridays for investor A.
4. In config.js enter the project URL and **publishable key** from the project settings. Keep all secret and service-role keys private.
5. From this directory run python -m http.server 8000 (Windows can use py -m http.server 8000). Open http://localhost:8000/dashboard.html. Connected mode needs internet access to load the client and reach Supabase.
6. Sign in as A: expect five entries, $1,200 and $24. Sign out and sign in as B: expect one entry, $1,000 and $20. The app queries the same table for each account. These different results test the database ownership policy. Refreshing clears the in-memory login.

This milestone uses a single test month and assumes all listed contributions cleared before January. The January amount is a sample obligation, rounded to the nearest cent. The calculator previews a weekly preference offline. Saving schedules, collecting funds, and recording payouts are later milestones.
