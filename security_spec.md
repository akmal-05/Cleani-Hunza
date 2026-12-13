# Clean Hunza Security Specification (Phase 0)

## Data Invariants
1. Anyone can submit a new litter report (`status == 'not_cleaned'`), but public report creation cannot set `status` to `'waiting_approval'` or `'cleaned'`, cannot pre-fill `afterPhoto` or `cleanedByVolunteerId`, and must use server timestamps (`createdAt == request.time`, `updatedAt == request.time`).
2. Only an authenticated verified Admin (`akmal.aleee@gmail.com` or doc in `/admins/{uid}`) can approve (`status: 'cleaned'`), reject (`status: 'not_cleaned'` with `rejectionReason`), edit report fields (`spot`, `village`, `landmark`, `note`, `status`), or delete reports.
3. Volunteers submitting an after-cleanup photo can only transition `status` from `'not_cleaned'` to `'waiting_approval'`, and can only modify `['status', 'afterPhoto', 'submittedByVolunteerId', 'rejectionReason', 'rejectedAt', 'updatedAt']` while keeping `id`, `spot`, `village`, `beforePhoto`, `createdAt` immutable.
4. Volunteer phone numbers are strictly isolated in `/volunteerPrivate/{volunteerId}` and NEVER stored on `/volunteers/{volunteerId}`. Only the Admin (or the verified owner matching `ownerUid`) can read `/volunteerPrivate/{volunteerId}`.
5. Volunteers cannot self-award points, cleanupsCount, or streakDays; only Admin can modify points/cleanups/streaks.
6. Only Admin can create, update, or delete `/places/{placeId}` or `/appConfig/{docId}`.

## Dirty Dozen Adversarial Payloads
1. Unauthenticated user attempts to create a report directly in `cleaned` status -> DENIED.
2. Unauthenticated user attempts to update a `not_cleaned` report directly to `cleaned` -> DENIED.
3. Unauthenticated user attempts to delete a report -> DENIED.
4. Non-admin signed-in user attempts to edit `spot` or `village` on an existing report -> DENIED.
5. Non-admin user attempts to approve or reject a `waiting_approval` report -> DENIED.
6. Unauthenticated user attempts to `get` or `list` `/volunteerPrivate` to scrape phone numbers -> DENIED.
7. Non-admin signed-in user attempts to `get` or `list` another volunteer's `/volunteerPrivate` document -> DENIED.
8. Non-admin user attempts to create a volunteer with `points: 9999` or `cleanupsCount: 50` -> DENIED.
9. Non-admin user attempts to increment their own `points` on `/volunteers/{id}` -> DENIED.
10. Attacker sends an unverified email spoofing admin email (`email_verified == false`) -> DENIED.
11. Attacker attempts a shadow-field injection (`isAdmin: true` or `ghostField: 1`) on `reports` or `volunteers` -> DENIED.
12. Attacker injects an oversized (>128 chars) or invalid document ID (`../etc`) -> DENIED.
