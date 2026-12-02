SURE IN BAYANE - PROFILE CARD + VERIFICATION BADGES

Included files:
- index.html: updated profile page card, follower button, research/follower/citation metrics, and integration of verification UI.
- sib-verification.js: translated verification form and role-specific badges/admin approval selection.

Database changes have already been applied to the connected Supabase project:
- profile_follows table with RLS policies for self-follow management.
- sib_profile_stats RPC for public research/follower counts on profiles visible in the directory.
- verification_levels now supports doctor/student/professor/researcher.
- verification_requests includes requested_level and approved_level.
- sib_approve_verification(req_id, p_level) requires the admin to choose the approved category.
- sib_pending_requests returns the requested category for admin review.

DEPLOY:
1. Extract this ZIP.
2. In the GitHub repository that publishes the website, replace the existing root index.html with this index.html.
3. Upload sib-verification.js into the same root folder as index.html.
4. Commit/publish the changes, then open the live site and test with two accounts.

IMPORTANT:
- This chat cannot publish directly to your GitHub Pages repository; the two files above are ready to upload.
- Citation count is calculated from OpenAlex for approved research entries that have a DOI. If no DOI is recorded, the site displays — rather than inventing a number.
- Profile cards and follow counts are visible only for profiles that have enabled the existing Researchers directory visibility setting.
- Admins must inspect the evidence and choose the correct badge category manually. A student card must never be approved as a doctor credential.
- The verification document remains private and is deleted after approval/rejection by the current review workflow.
