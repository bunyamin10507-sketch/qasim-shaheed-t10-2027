# Qasim Shaheed T10 League 2027
## Scoring & Tournament Management MVP

This is a responsive Progressive Web App (PWA) starter project for the league. It includes:
- Public live-score centre
- Manual scorer desk with runs, wides, no-balls, byes, leg-byes, wickets and undo
- Team-name editor
- Proposed 15-match / 8-team fixture list
- Group A and B points-table layout
- League settings
- Local browser persistence
- Optional Firebase Firestore live-sync connection scaffold
- PWA manifest and service worker

## Important status
This is a working development prototype, not a production-ready scoring service. In Local Demo mode, data is saved in the current browser only. Different phones will NOT share scores until Firebase is configured and deployed. The scorer controls are not protected by login in this demo. Do not use it as the official match record until authentication, database security rules, match validation, scorecard testing and backups are completed.

## Run locally
1. Install Node.js (LTS).
2. In this folder run: `npx serve .`
3. Open the local URL shown by the command.
4. For PWA installation, use HTTPS hosting (or localhost for testing).

You can also use Python: `python -m http.server 8000` and open `http://localhost:8000`.

## Enable multi-device live sync (Firebase)
1. Create a Firebase project at https://console.firebase.google.com/
2. Add a Web App and copy its Firebase web config into `firebase-config.js`.
3. Enable Cloud Firestore.
4. Deploy the site over HTTPS.
5. Before real use, add Firebase Authentication and restrict write access to authenticated scorers/admins. Public visitors should have read-only access to published match data.
6. Replace the demo single-document data model with separate collections for tournaments, teams, players, matches, innings and ball events before production.

The included Firestore connection is intentionally a starter scaffold. It syncs one state document and is not a substitute for production security rules or role-based authentication. Never publish Firebase Admin SDK/service-account credentials in this web app.

## Proposed production database structure
- tournaments/{tournamentId}
- teams/{teamId}
- players/{playerId}
- matches/{matchId}
- matches/{matchId}/innings/{inningsId}
- matches/{matchId}/innings/{inningsId}/deliveries/{deliveryId}
- users/{userId} with role: admin, scorer, viewer

## Production features still required
- Secure admin/scorer login and role permissions
- Ball-event ledger with edit audit trail
- Batter and bowler statistics, strike rotation and dismissal types
- Legal-ball / over validation and innings completion rules
- Automatic points, NRR, tie-breakers and standings
- Match toss, playing XI, substitutions and player registration
- Multiple concurrent scorers / conflict prevention
- Public read-only live score links
- Export scorecards and tournament reports to PDF/Excel
- Automated backups, error logging and test coverage
- Native Android/iOS store packaging if desired

## Suggested scoring workflow
1. Admin creates the tournament and registers teams and players.
2. Admin creates a fixture and assigns a scorer.
3. Scorer selects match, innings, batting side and batter/bowler names.
4. Scorer records each delivery using the scoring buttons.
5. Public Live Centre displays the latest saved score.
6. After production upgrade, final scorecards update player stats, points and NRR.

## Cricket rules note
The demo records basic team runs and legal balls. It does not yet implement complete official cricket scoring logic, including all dismissal types, run-outs, penalty runs, batter strike changes, bowler figures, over-end strike rotation or full NRR. Confirm the tournament's playing conditions before production.


## Role-based access model (added)
- Public visitor: no login; read-only live centre, fixtures and points page.
- Scorer: Firebase email/password login; can use Scorer Desk and submit score updates.
- Admin: same scoring rights in this MVP; production admin controls should be expanded for managing users, fixtures and teams.
- Users without an assigned `admin` or `scorer` role are signed out.
- Firestore rules deny all client writes to `/users/{uid}`, so a user cannot grant themselves privileges.

### Firebase role setup
1. Enable Email/Password under Firebase Authentication.
2. Create scorer/admin accounts in Firebase Authentication.
3. Copy each account's UID.
4. In Firestore, create `users/{UID}` with a field `role` set to exactly `scorer` or `admin`.
5. Publish `firestore.rules` in Firebase Console > Firestore Database > Rules.
6. Set the Firebase web config in `firebase-config.js`.
7. Deploy the site over HTTPS.

### Security and production warning
The browser app is a starter. Before official tournament use, have a developer test the rules and scoring workflow. The current prototype stores the full match state in one Firestore document and has simplified cricket logic. Production should use individual match/innings/delivery documents, transactions or server validation, immutable delivery audit history, and separate admin permissions for team/fixture management. Never put service-account keys in this project.
