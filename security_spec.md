# MG AppStore Firestore Security Specification

## 1. Data Invariants
1. A `UserProfile` document at `/users/{userId}` cannot be created with `role != "user"` unless the caller is a verified Admin.
2. User PII (`email`) is strictly isolated in `/users/{userId}/private/info` and is only readable/writable by the owner (`request.auth.uid == userId`) or a verified Admin.
3. Only verified developers (`role == "developer"`) or admins (`isAdmin()`) can create `StoreApp` documents in `/apps/{appId}`, and all newly created apps must start with `status == "pending"`, `downloads == 0`, and `developerId == request.auth.uid`.
4. Only a verified Admin can transition a `StoreApp` `status` to `"approved"` or `"rejected"`.
5. Developers can only update metadata/APK fields on their own apps (`existing().developerId == request.auth.uid`) and any edit resets `status` to `"pending"` without altering `downloads` or `developerId`.
6. A `DownloadRecord` in `/downloads/{downloadId}` must reference an existing `approved` app, must bind `userId == request.auth.uid`, and is immutable once created.
7. Incrementing `downloads` on `/apps/{appId}` is strictly limited to `+1` on already-approved apps via an allowed field diff (`['downloads', 'updatedAt']`).
8. A `DeveloperRequest` at `/developer_requests/{requestId}` can be auto-approved on first-time atomic submission by the verified owner (`requestId == request.auth.uid`, `!exists(developer_requests/{uid})`) alongside an atomic upgrade of `/users/{uid}` to `role == "developer"` (never `"admin"`). If Admin rejects/revokes a developer (`status == "rejected"`), the user is demoted to `role == "user"` and cannot self-approve again.
9. A `StoreApp` cannot be created or updated with `scanStatus == "blocked"`.
10. Every newly created `StoreApp` must include a validated `iconUrl` (`https://` or non-SVG raster `data:image/*` up to 40,000 chars) and a `privacyPolicyUrl` (`https://` or `http://` up to 500 chars), plus at most 4 optional `screenshots` (each validated as safe image URI up to 150,000 chars).
11. Every `StoreApp` may declare `internetMode` (`online_required` | `offline_capable` | `both`), `sharesUserData` (`boolean`), and `dataSafetyNote` (`<= 250` chars).
12. User reviews at `/apps/{appId}/reviews/{userId}` require `isVerifiedUser()`, bind `userId == request.auth.uid`, enforce `rating` integer `1..5` and `comment` `2..500` chars on `approved` apps, and gate aggregate `rating`/`ratingCount` updates via `existsAfter()`.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Self-Assigned Admin Role on Signup**: Create `/users/attacker` with `role: "admin"`.
2. **Privilege Escalation Update**: Update `/users/victim` setting `role: "admin"` or setting `role: "developer"` after Admin rejection.
3. **PII Scraping**: Read `/users/victim/private/info` or `/developer_requests/victim` as another signed-in user.
4. **Shadow Field Injection**: Create `/apps/app1` with extra ghost field `isFeatured: true`.
5. **Identity Spoofing on App Create**: Create `/apps/app2` with `developerId: "otherUid"`.
6. **Status Shortcutting on Create**: Create `/apps/app3` with `status: "approved"`.
7. **Non-Admin App Approval**: Update `/apps/app1` changing `status` to `"approved"` as developer.
8. **Download Count Tampering**: Update `/apps/app1` setting `downloads: 999999`.
9. **Admin Email Spoofing via Unverified Password Account**: Attempt any Admin read/write when `request.auth.token.email_verified == false`.
10. **ID Poisoning**: Create `/apps/invalid$id!` with disallowed characters or > 128 chars.
11. **Re-Approval Bypass After Admin Rejection**: Update a rejected `/developer_requests/{uid}` setting `status: "approved"` as non-admin.
12. **Blocked APK Submission**: Create or update `/apps/{appId}` with `scanStatus: "blocked"`.
