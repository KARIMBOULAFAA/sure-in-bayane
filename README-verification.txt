SURE IN BAYANE — Verification request update

Files:
- sib-verification.js: updated verification form and admin review panel.

Install:
1. Upload sib-verification.js to the same website root folder as index.html.
2. Replace the old sib-verification.js file when asked.
3. Keep the existing index.html; it already loads ./sib-verification.js.
4. Publish/deploy the website.

What this update does:
- Lets a member select Student, Doctor, Professor, or Researcher.
- Filters document choices to reduce role/document mismatches.
- Saves user_id and requested_level with each request.
- Hides the request form while the newest request is pending and shows status/history inside the profile.
- Lets the admin choose the final approved badge category before approval.

Important:
- This is a frontend file update only. It does not publish to GitHub Pages automatically.
- The connected Supabase project must already have the verification tables, storage bucket, RLS policies, admin RPCs, and admin-notification trigger configured.
- After deployment, test with a normal account and a separate admin account. Verify that the admin notification is visible in the site's notification UI; an inserted notification row alone does not prove the UI displays it.
