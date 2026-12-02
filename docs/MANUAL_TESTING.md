# Click-by-click reviewer guide

Run the README setup, keep PostgreSQL and `npm run dev` running, then open `http://127.0.0.1:5180`. Demo password: `StoreRate!2026`. Use the same browser origin throughout.

## Administrator

1. Log in as `admin@storerate.local`. Confirm Overview shows user, store and rating totals.
2. Choose **Add a user**. Try a 19-character name and an invalid password; confirm the inline errors. Create a valid normal user, e.g. name `Reviewer Normal User Account`, a unique email, an address, password `ReviewPass!`, role **Normal user**.
3. Create another account named `Reviewer Store Owner Account`, with a different unique email and role **Store owner**.
4. In Users, fill Name, Email, Address and Role together and select **Apply filters**. Confirm all filters apply. **Clear** resets them. Click each column heading twice; use **Next** and **Previous**.
5. Click the owner's name. Confirm details show the role and **No store assigned**.
6. Choose Stores → **Add store**. Select **Select an existing owner**, search the owner's email, choose the matching account, then enter store name `Reviewer Neighbourhood Store`, store email and address `24 Reviewer Road, Pune`. Select **Create store**.
7. Search the new store; confirm **Not yet rated**. Sort each store column in both directions. Go back to the owner details; confirm the associated store appears.
8. Add another store using **Create an owner with this store**. Complete all owner fields. Both records should be created together. Trying an already-used owner email must fail without creating the store.
9. Log out. Open `/admin/users` directly; the app should return to login.

## Member

1. Select **Create an account**. Enter a 20–60 character full name, unique valid email, required address and a valid 8–16 character password. No role selector is offered.
2. Log in using the new account. Search by store name and address together; choose the reviewer store.
3. Select **Rate store**. Choose **4 stars**, then **Save rating**. Confirm **Your rating 4 / 5**, updated average, and **Edit rating**.
4. Edit to **5 stars**. The rating count must stay the same. Refresh the browser; search again and confirm your 5-star rating remains.
5. Change Sort by to Overall rating and toggle Ascending/Descending. Clear filters and try both pagination controls. Find an unrated store and confirm it is not displayed as 0 stars.
6. Open `/admin` manually. Confirm the access-restricted page. Choose **Go to my workspace**.
7. Open Password settings. Enter an incorrect current password and verify the safe error. Enter the correct current password and a valid new password. Confirm return to login. The old password must fail; the new password must work.
8. Log out and back in; confirm the rating persists.

## Store owner

1. Log in as the owner created above. My store should show the reviewer store, average 5.0 and one rating.
2. Select **View customer ratings**. Confirm the member's name, 5-star score and update time. Customer email/address must not appear.
3. Search by customer name. Sort Customer name, Rating and Last submitted / updated both ways. Search nonsense and confirm the empty state; clear the filter.
4. Open `/admin/users` and `/stores` directly. Both should show access restriction.
5. Change the owner's password, log in with it, then log out.
6. Log in as `owner12@storerate.local` to see an unrated store: null average, zero ratings and an empty customer table.

## Layout, keyboard and failure recovery

1. Test desktop, tablet and a 390px-wide mobile view. On mobile use the navigation menu. Tables may scroll within their container; the page should not overflow horizontally.
2. Use Tab/Shift+Tab to reach links, inputs, password visibility controls and buttons. Open a rating dialog with the keyboard, use the radio group and press Escape. Focus should return to the opener.
3. In browser developer tools, set Network → Offline and trigger a store filter. Confirm a connection error. Restore Online and click **Try again**.
4. Use a slow network to see actual loading states. Rapidly double-click a submission; only one pending request should be sent.
5. Stop only the backend, restart it, refresh the member page and check that the saved rating and session persist. Restarting PostgreSQL with its existing data directory should preserve records too; this latter restart is not in the automated suite.
6. Check the browser console for unexpected application errors. Expected failed HTTP requests during intentional negative tests are distinguishable from uncaught JavaScript errors.

Changing demo passwords persists. The seed deliberately does not reset existing passwords. Use fresh databases for a completely clean demonstration.
