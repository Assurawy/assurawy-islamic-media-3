"use client";

import { useEffect, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import T from "@/components/dashboard/T";

type Preferences = {
  pushEnabled: boolean;
  emailEnabled: boolean;
  lessonReminders: boolean;
  quizReminders: boolean;
  courseAnnouncements: boolean;
  liveClassReminders: boolean;
  assignmentReminders: boolean;
  achievementAlerts: boolean;
};

const CATEGORY_LABELS: Array<{ key: keyof Preferences; label: string }> = [
  { key: "lessonReminders", label: "Lesson reminders" },
  { key: "quizReminders", label: "Quiz reminders" },
  { key: "courseAnnouncements", label: "New courses" },
  { key: "liveClassReminders", label: "Live class reminders" },
  { key: "assignmentReminders", label: "Assignment reminders" },
  { key: "achievementAlerts", label: "Achievements & certificates" },
];

/**
 * Replaces the old local-only "Notifications" settings block (which saved
 * into a generic `settings` blob nothing on the backend actually read) with
 * one wired to the real GET/PUT /api/notifications/preferences endpoints.
 * Each toggle saves itself immediately — no dependency on the page's
 * separate "Save All Settings" button.
 */
export default function NotificationPreferencesPanel({ darkMode = false }: { darkMode?: boolean }) {
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/notifications/preferences")
      .then((r) => r.json())
      .then((data) => setPrefs(data))
      .catch(() => {});
  }, []);

  async function update(patch: Partial<Preferences>) {
    if (!prefs) return;
    const next = { ...prefs, ...patch };
    setPrefs(next); // optimistic
    setSaving(Object.keys(patch)[0]);
    try {
      await fetch("/api/notifications/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
    } catch {
      setPrefs(prefs); // revert on failure
    } finally {
      setSaving(null);
    }
  }

  return (
    <div
      className={`rounded-2xl border p-6 space-y-4 shadow-sm ${
        darkMode ? "border-slate-700 bg-slate-800" : "border-deep/10 bg-white"
      }`}
    >
      <div className="flex items-center gap-2 border-b pb-3 dark:border-slate-700">
        {prefs?.pushEnabled === false ? (
          <BellOff className="h-5 w-5 text-gold" />
        ) : (
          <Bell className="h-5 w-5 text-gold" />
        )}
        <h3 className="font-display text-lg font-bold"><T k="Notifications" /></h3>
      </div>

      {!prefs ? (
        <p className="text-sm text-slate-400"><T k="Loading..." /></p>
      ) : (
        <>
          <label className="flex cursor-pointer items-center justify-between">
            <div>
              <span className="text-sm font-semibold"><T k="Push notifications" /></span>
              <p className="text-xs text-slate-400"><T k={"Alerts on this device, even when the app isn't open."} /></p>
            </div>
            <input
              type="checkbox"
              checked={prefs.pushEnabled}
              onChange={(e) => update({ pushEnabled: e.target.checked })}
              className="h-4 w-4 accent-emerald rounded"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between">
            <span className="text-sm"><T k="Email notifications" /></span>
            <input
              type="checkbox"
              checked={prefs.emailEnabled}
              onChange={(e) => update({ emailEnabled: e.target.checked })}
              className="h-4 w-4 accent-emerald rounded"
            />
          </label>

          <div className="border-t border-deep/10 pt-3 dark:border-slate-700">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400"><T k="By category" /></p>
            <div className="space-y-2.5">
              {CATEGORY_LABELS.map(({ key, label }) => (
                <label key={key} className="flex cursor-pointer items-center justify-between">
                  <span className="text-sm"><T k={label} /></span>
                  <input
                    type="checkbox"
                    checked={Boolean(prefs[key])}
                    onChange={(e) => update({ [key]: e.target.checked } as Partial<Preferences>)}
                    className="h-4 w-4 accent-emerald rounded"
                  />
                </label>
              ))}
            </div>
          </div>

          {saving && <p className="text-xs text-emerald"><T k="Saving..." /></p>}
        </>
      )}
    </div>
  );
}
