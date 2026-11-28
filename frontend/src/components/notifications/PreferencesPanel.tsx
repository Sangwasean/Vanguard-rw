'use client';

import { CATEGORY_LABEL, type NotifCategory } from '@/lib/notifications';
import { useNotifications } from '@/lib/notifications-context';

export function PreferencesPanel() {
  const { prefs, setPref } = useNotifications();
  const cats = Object.keys(CATEGORY_LABEL) as NotifCategory[];

  return (
    <section aria-labelledby="prefs-h" className="panel p-4">
      <h2 id="prefs-h" className="text-lg font-bold">How you get notified</h2>
      <p className="mt-1 text-sm text-mute">
        Everything always appears here in the app. Text messages (SMS) are the most reliable on weak data connections, and they go to the phone number on your account.
      </p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[420px] text-left text-sm">
          <thead className="text-mute">
            <tr>
              <th scope="col" className="py-2 pr-3 font-medium">Type</th>
              <th scope="col" className="px-3 py-2 text-center font-medium">In the app</th>
              <th scope="col" className="px-3 py-2 text-center font-medium">SMS</th>
              <th scope="col" className="px-3 py-2 text-center font-medium">Email</th>
            </tr>
          </thead>
          <tbody>
            {cats.map((c) => (
              <tr key={c} className="border-t border-line">
                <th scope="row" className="py-3 pr-3 font-semibold">
                  {CATEGORY_LABEL[c].title}
                  <span className="block text-xs font-normal text-mute">{CATEGORY_LABEL[c].hint}</span>
                </th>
                <td className="px-3 py-3 text-center">
                  <input type="checkbox" checked disabled aria-label={`${CATEGORY_LABEL[c].title} in the app (always on)`} className="h-5 w-5 accent-[#1D6B45]" />
                </td>
                {(['sms', 'email'] as const).map((ch) => (
                  <td key={ch} className="px-3 py-3 text-center">
                    <input
                      type="checkbox"
                      checked={prefs[c][ch]}
                      onChange={(e) => setPref(c, ch, e.target.checked)}
                      aria-label={`${CATEGORY_LABEL[c].title} by ${ch === 'sms' ? 'SMS' : 'email'}`}
                      className="h-5 w-5 accent-[#1D6B45]"
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-mute">Your choices are saved on this device for now. They will be saved to your account once sign-in is connected.</p>
    </section>
  );
}