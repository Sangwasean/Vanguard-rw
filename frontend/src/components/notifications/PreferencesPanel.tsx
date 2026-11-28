'use client';

import { CATEGORY_LABEL, type NotifCategory } from '@/lib/notifications';
import { useNotifications } from '@/lib/notifications-context';

/** Which notification categories are also emailed. Saved to the account on the server. */
export function PreferencesPanel() {
  const { prefs, prefsError, setEmailPref, signedIn } = useNotifications();
  const categories = Object.keys(CATEGORY_LABEL) as NotifCategory[];

  if (!signedIn) return null;

  return (
    <section aria-labelledby="prefs-h" className="panel p-4">
      <h2 id="prefs-h" className="text-lg font-bold">How you get notified</h2>
      <p className="mt-1 text-sm text-mute">
        Everything always appears here in the app. Choose which kinds of notification are also sent to the email address on your account.
      </p>
      {prefsError && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-danger">{prefsError}</p>}
      {!prefs ? (
        !prefsError && <p role="status" className="mt-3 text-sm text-mute">Loading your choices…</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[360px] text-left text-sm">
            <thead className="text-mute">
              <tr>
                <th scope="col" className="py-2 pr-3 font-medium">Type</th>
                <th scope="col" className="px-3 py-2 text-center font-medium">In the app</th>
                <th scope="col" className="px-3 py-2 text-center font-medium">Email</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((category) => (
                <tr key={category} className="border-t border-line">
                  <th scope="row" className="py-3 pr-3 font-semibold">
                    {CATEGORY_LABEL[category].title}
                    <span className="block text-xs font-normal text-mute">{CATEGORY_LABEL[category].hint}</span>
                  </th>
                  <td className="px-3 py-3 text-center">
                    <input type="checkbox" checked disabled aria-label={`${CATEGORY_LABEL[category].title} in the app (always on)`} className="h-5 w-5 accent-[#1D6B45]" />
                  </td>
                  <td className="px-3 py-3 text-center">
                    <input
                      type="checkbox"
                      checked={prefs[category].email}
                      onChange={(event) => setEmailPref(category, event.target.checked)}
                      aria-label={`${CATEGORY_LABEL[category].title} by email`}
                      className="h-5 w-5 accent-[#1D6B45]"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
