"use client";

import React, { useState, useEffect } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { ta } from "@/lib/auth-i18n";
import type { Lang } from "@/lib/i18n";
import { useSearchParams } from "next/navigation";
import NotificationPreferencesPanel from "@/components/dashboard/NotificationPreferencesPanel";
import QuranLearningPanel from "@/components/quran/QuranLearningPanel";
import { 
  Award, 
  BarChart2, 
  Download, 
  CheckCircle, 
  Star,
  Camera,
  Settings,
  Lock,
  Moon,
  Sun,
  Globe,
  User,
  ShieldCheck,
  Save,
  Upload
} from "lucide-react";

interface Certificate {
  id: string;
  title: string;
  date: string;
  downloadUrl: string;
}

interface QuizScore {
  id: string;
  courseName: string;
  score: number;
  totalQuestions: number;
  status: "Passed" | "Failed";
}

export default function StudentProfile() {
  const { lang, setLanguage } = useLanguage();
  const a = (text: string) => ta(text, lang);
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");

  const [activeTab, setActiveTab] = useState<"profile" | "settings">(
    tabParam === "settings" ? "settings" : "profile"
  );

  useEffect(() => {
    if (tabParam === "settings") {
      setActiveTab("settings");
    } else if (tabParam === "profile") {
      setActiveTab("profile");
    }
  }, [tabParam]);

  const [loadingProfile, setLoadingProfile] = useState(false);
  const [loadingSettings, setLoadingSettings] = useState(false);
  const [imageUploading, setImageUploading] = useState(false);

  // User Profile Data
  const [user, setUser] = useState({
    name: "",
    email: "",
    bio: "",
    avatarUrl: "",
  });

  // Settings States
  const [settings, setSettings] = useState({
    darkMode: false,
    language: lang,
    notifications: {
      emailAlerts: true,
      quizReminders: true,
      newCourses: false,
    },
    passwords: {
      current: "",
      new: "",
      confirm: "",
    },
  });

  // Dynamic Data daga Database
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [quizScores, setQuizScores] = useState<QuizScore[]>([]);

  // Fetch real user data from API on load
  useEffect(() => {
    async function fetchUserData() {
      try {
        const res = await fetch("/api/user/profile");
        if (res.ok) {
          const data = await res.json();
          setUser({
            name: data.name || "",
            email: data.email || "",
            bio: data.bio || "",
            avatarUrl: data.image || data.avatarUrl || "",
          });
          if (data.certificates) setCertificates(data.certificates);
          if (data.quizScores) setQuizScores(data.quizScores);
          if (data.settings) setSettings((prev) => ({
            ...prev,
            ...data.settings,
            language: lang,
            passwords: { current: "", new: "", confirm: "" },
          }));
        }
      } catch (err) {
        console.error("Error fetching user data:", err);
      }
    }
    fetchUserData();
  }, [lang]);

  // Handle Image Upload & Auto Save
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImageUploading(true);
    const reader = new FileReader();

    reader.onloadend = async () => {
      const base64Image = reader.result as string;
      setUser((prev) => ({ ...prev, avatarUrl: base64Image }));

      try {
        const res = await fetch("/api/user/profile", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ avatarUrl: base64Image }),
        });

        if (res.ok) {
          alert(a("Profile photo saved successfully."));
        }
      } catch (err) {
        console.error("Error uploading image:", err);
      } finally {
        setImageUploading(false);
      }
    };

    reader.readAsDataURL(file);
  };

  // Save Profile Form Changes
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoadingProfile(true);

    try {
      const res = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(user),
      });

      if (res.ok) {
        alert(a("Profile information saved successfully."));
      } else {
        alert(a("Error saving profile details."));
      }
    } catch (error) {
      alert(a("Error saving profile details."));
    } finally {
      setLoadingProfile(false);
    }
  };

  // Save All General Settings
  const handleSaveSettings = async () => {
    setLoadingSettings(true);
    try {
      const res = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settings: Object.fromEntries(Object.entries(settings).filter(([key]) => key !== "passwords")),
        }),
      });

      if (res.ok) {
        alert(a("All other settings saved successfully."));
      } else {
        alert(a("Error saving settings."));
      }
    } catch (error) {
      alert(a("Error saving settings."));
    } finally {
      setLoadingSettings(false);
    }
  };

  // Handle Password Change
  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings.passwords.current) {
      alert(a("Please enter your current password."));
      return;
    }
    if (settings.passwords.new.length < 8) {
      alert(a("New password must be at least 8 characters."));
      return;
    }
    if (settings.passwords.new !== settings.passwords.confirm) {
      alert(a("New passwords do not match."));
      return;
    }

    try {
      const res = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: settings.passwords.current,
          password: settings.passwords.new,
        }),
      });

      if (res.ok) {
        alert(a("Password changed successfully."));
      } else {
        const data = await res.json().catch(() => ({}));
        alert(a(data.error || "Unable to change password."));
      }
    } catch (err) {
      alert(a("Error changing password."));
    }

    setSettings({
      ...settings,
      passwords: { current: "", new: "", confirm: "" },
    });
  };

  return (
    <div className={`profile-luxury min-h-screen transition-colors duration-200 ${settings.darkMode ? "profile-dark bg-slate-900 text-slate-100" : "bg-cream text-deep"} py-10 px-4 sm:px-6 lg:px-8 pb-24`}>
      <div className="lux-page mx-auto max-w-5xl space-y-7 sm:space-y-9">
        
        {/* Navigation Tabs */}
        <div className="flex gap-2 overflow-x-auto border-b border-deep/10 pb-1">
          <button
            onClick={() => setActiveTab("profile")}
            className={`flex min-h-11 shrink-0 items-center gap-2 rounded-t-xl border-b-2 px-4 pb-3 pt-2 font-semibold text-sm transition-all ${
              activeTab === "profile"
                ? "border-[#C59B3B] text-[#114B36] dark:text-[#C59B3B]"
                : "border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            }`}
          >
            <User className="w-4 h-4" />
            {a("Profile")}
          </button>
          <button
            onClick={() => setActiveTab("settings")}
            className={`flex items-center gap-2 pb-4 px-4 font-semibold text-sm border-b-2 transition-all ${
              activeTab === "settings"
                ? "border-[#C59B3B] text-[#114B36] dark:text-[#C59B3B]"
                : "border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            }`}
          >
            <Settings className="w-4 h-4" />
            {a("Settings")}
          </button>
        </div>

        {/* TAB 1: PROFILE PAGE */}
        {activeTab === "profile" && (
          <div className="space-y-8">
            <form onSubmit={handleSaveProfile} className={`rounded-3xl border p-5 shadow-card sm:p-8 ${settings.darkMode ? "bg-slate-800 border-slate-700" : "border-deep/10 bg-white"}`}>
              <div className="flex flex-col sm:flex-row items-center gap-6 mb-6">
                
                {/* Avatar with Camera Button */}
                <div className="flex flex-col items-center gap-2">
                  <div className="relative group">
                    <img
                      src={user.avatarUrl || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=200"}
                      alt={user.name || "User"}
                      className="h-28 w-28 rounded-full border-4 border-gold/70 object-cover shadow-lg shadow-deep/10"
                    />
                    <label 
                      className="absolute bottom-0 right-0 bg-[#114B36] text-white p-2.5 rounded-full hover:bg-[#0B3525] transition cursor-pointer shadow-md"
                      title={a("Change Photo")}
                    >
                      <Camera className="w-4 h-4" />
                      <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                    </label>
                  </div>
                  {imageUploading && (
                    <span className="text-xs text-amber-600 animate-pulse flex items-center gap-1">
                      <Upload className="w-3 h-3" /> {a("Saving photo…")}
                    </span>
                  )}
                </div>

                {/* Profile Info */}
                <div className="flex-1 text-center sm:text-left space-y-2">
                  <div className="flex items-center justify-center sm:justify-start gap-2">
                    <h1 className="text-2xl font-bold">{user.name || a("Assurawy Student")}</h1>
                    <div className="flex text-amber-400">
                      {[...Array(5)].map((_, i) => (
                        <Star key={i} className="w-4 h-4 fill-current" />
                      ))}
                    </div>
                  </div>
                  <p className="text-slate-500 dark:text-slate-400 text-sm">{user.email}</p>
                </div>
              </div>

              {/* Form Input fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 dark:border-slate-700">
                <div>
                  <label className="block text-xs font-medium mb-1">{a("Full Name")}</label>
                  <input
                    type="text"
                    value={user.name}
                    onChange={(e) => setUser({ ...user, name: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm dark:bg-slate-700 dark:border-slate-600 focus:outline-none focus:ring-2 focus:ring-[#C59B3B]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">{a("Email Address")}</label>
                  <input
                    type="email"
                    value={user.email}
                    onChange={(e) => setUser({ ...user, email: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg text-sm dark:bg-slate-700 dark:border-slate-600 focus:outline-none focus:ring-2 focus:ring-[#C59B3B]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1">{a("Bio")}</label>
                  <textarea
                    value={user.bio}
                    onChange={(e) => setUser({ ...user, bio: e.target.value })}
                    rows={2}
                    className="w-full px-3 py-2 border rounded-lg text-sm dark:bg-slate-700 dark:border-slate-600 focus:outline-none focus:ring-2 focus:ring-[#C59B3B]"
                  />
                </div>
              </div>

              {/* SAVE PROFILE BUTTON - An sauke shi kuma aka mai da shi Red */}
              <div className="flex justify-end pt-6 mt-4 border-t border-slate-100 dark:border-slate-700">
                <button
                  type="submit"
                  disabled={loadingProfile}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-[#114B36] text-white rounded-xl text-sm font-semibold hover:bg-[#0B3525] transition shadow-lg shadow-[#114B36]/20"
                >
                  <Save className="w-4 h-4" />
                  {loadingProfile ? a("Saving…") : a("Save Profile")}
                </button>
              </div>
            </form>

            {/* Certificates & Quiz Scores Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className={`rounded-2xl shadow-sm border p-6 ${settings.darkMode ? "bg-slate-800 border-slate-700" : "bg-white border-slate-100"}`}>
                <div className="flex items-center gap-2 mb-6">
                  <div className="p-2 bg-amber-50 dark:bg-amber-950 rounded-lg text-amber-600 dark:text-amber-400">
                    <Award className="w-5 h-5" />
                  </div>
                  <h2 className="text-lg font-bold">{a("Certificates")}</h2>
                </div>

                <div className="space-y-4">
                  {certificates.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">{a("No certificates yet.")}</p>
                  ) : (
                    certificates.map((cert) => (
                      <div
                        key={cert.id}
                        className={`flex items-center justify-between p-4 rounded-xl border ${settings.darkMode ? "bg-slate-900/50 border-slate-700" : "bg-slate-50 border-slate-100"} hover:shadow-sm transition`}
                      >
                        <div>
                          <h4 className="font-semibold text-sm">{cert.title}</h4>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{a("Date:")} {cert.date}</p>
                        </div>
                        <a
                          href={cert.downloadUrl}
                          className="flex items-center gap-1 text-xs font-medium text-[#114B36] dark:text-[#C59B3B] bg-[#FAF7F0] dark:bg-[#114B36]/20 p-2 rounded-lg"
                        >
                          <Download className="w-4 h-4" />
                          <span>{a("Download")}</span>
                        </a>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className={`rounded-2xl shadow-sm border p-6 ${settings.darkMode ? "bg-slate-800 border-slate-700" : "bg-white border-slate-100"}`}>
                <div className="flex items-center gap-2 mb-6">
                  <div className="p-2 bg-blue-50 dark:bg-blue-950 rounded-lg text-blue-600 dark:text-blue-400">
                    <BarChart2 className="w-5 h-5" />
                  </div>
                  <h2 className="text-lg font-bold">{a("Quiz Scores")}</h2>
                </div>

                <div className="space-y-4">
                  {quizScores.length === 0 ? (
                    <p className="text-xs text-slate-400 italic">{a("No quiz attempts yet.")}</p>
                  ) : (
                    quizScores.map((quiz) => (
                      <div
                        key={quiz.id}
                        className={`p-4 rounded-xl border ${settings.darkMode ? "bg-slate-900/50 border-slate-700" : "bg-slate-50 border-slate-100"} space-y-2`}
                      >
                        <div className="flex justify-between items-center">
                          <h4 className="font-semibold text-sm">{quiz.courseName}</h4>
                          <span className="text-xs font-semibold px-2.5 py-1 bg-[#FAF7F0] dark:bg-[#114B36]/20 text-[#114B36] dark:text-[#C59B3B] rounded-full flex items-center gap-1">
                            <CheckCircle className="w-3 h-3" /> {quiz.status}
                          </span>
                        </div>
                        
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400">
                            <span>{a("Score:")} {quiz.score} / {quiz.totalQuestions}</span>
                            <span>{Math.round((quiz.score / quiz.totalQuestions) * 100)}%</span>
                          </div>
                          <div className="w-full bg-slate-200 dark:bg-slate-700 h-2 rounded-full overflow-hidden">
                            <div
                              className="bg-[#C59B3B] h-full rounded-full"
                              style={{ width: `${(quiz.score / quiz.totalQuestions) * 100}%` }}
                            ></div>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: SETTINGS PAGE */}
        {activeTab === "settings" && (
          <div className="space-y-8">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold flex items-center gap-2">
                  <Settings className="w-6 h-6 text-[#114B36]" />
                  {a("Settings")}
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400">{a("Manage your account and preferences.")}</p>
              </div>
              <div className="flex text-amber-400">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-5 h-5 fill-current" />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              
              {/* 1. Change Photo */}
              <div className={`rounded-2xl shadow-sm border p-6 space-y-4 ${settings.darkMode ? "bg-slate-800 border-slate-700" : "bg-white border-slate-100"}`}>
                <div className="flex items-center gap-2 border-b pb-3 dark:border-slate-700">
                  <Camera className="w-5 h-5 text-[#114B36]" />
                  <h3 className="font-bold text-lg">{a("Change Photo")}</h3>
                </div>

                <div className="flex items-center gap-4">
                  <img
                    src={user.avatarUrl || "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=200"}
                    alt={a("Current Avatar")}
                    className="w-20 h-20 rounded-full object-cover border-2 border-[#C59B3B]"
                  />
                  <div className="space-y-2">
                    <label className="inline-flex items-center gap-2 bg-[#114B36] text-white px-4 py-2 rounded-xl text-xs font-medium cursor-pointer hover:bg-[#0B3525] transition">
                      <Camera className="w-4 h-4" />
                      <span>{a("Choose New Photo")}</span>
                      <input type="file" onChange={handleImageUpload} className="hidden" accept="image/*" />
                    </label>
                    <p className="text-xs text-slate-400">{a("PNG, JPG or WEBP (Max 2MB).")}</p>
                  </div>
                </div>
              </div>

              {/* 2. Appearance & Dark Mode */}
              <div className={`rounded-2xl shadow-sm border p-6 space-y-4 ${settings.darkMode ? "bg-slate-800 border-slate-700" : "bg-white border-slate-100"}`}>
                <div className="flex items-center gap-2 border-b pb-3 dark:border-slate-700">
                  {settings.darkMode ? <Moon className="w-5 h-5 text-[#C59B3B]" /> : <Sun className="w-5 h-5 text-amber-500" />}
                  <h3 className="font-bold text-lg">{a("Appearance")}</h3>
                </div>

                <div className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-medium text-sm">{a("Dark Theme")}</p>
                    <p className="text-xs text-slate-400">{a("Switch the page to a dark theme.")}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSettings({ ...settings, darkMode: !settings.darkMode })}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      settings.darkMode ? "bg-[#114B36]" : "bg-slate-300"
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        settings.darkMode ? "translate-x-6" : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* 3. Language Preference */}
              <div className={`rounded-2xl shadow-sm border p-6 space-y-4 ${settings.darkMode ? "bg-slate-800 border-slate-700" : "bg-white border-slate-100"}`}>
                <div className="flex items-center gap-2 border-b pb-3 dark:border-slate-700">
                  <Globe className="w-5 h-5 text-blue-500" />
                  <h3 className="font-bold text-lg">{a("Language")}</h3>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-400">{a("Choose your preferred language")}</label>
                  <select
                    value={settings.language}
                    onChange={(e) => { const next = e.target.value as Lang; setSettings({ ...settings, language: next }); setLanguage(next); }}
                    className="w-full px-3 py-2 border rounded-xl text-sm dark:bg-slate-700 dark:border-slate-600 focus:outline-none focus:ring-2 focus:ring-[#C59B3B]"
                  >
                    <option value="ha">Hausa</option>
                    <option value="en">English</option>
                    <option value="ar">العربية (Arabic)</option>
                  </select>
                </div>
              </div>

              {/* 4. Notifications — was two local-only checkboxes that saved
                  into a blob nothing on the backend read; now wired to the
                  real notification preferences (push + email + per-category). */}
              <NotificationPreferencesPanel darkMode={settings.darkMode} />

              <QuranLearningPanel darkMode={settings.darkMode} />

              {/* SAVE ALL SETTINGS BUTTON - An mayar da shi Red mai kyau da kyalli */}
              <div className={`md:col-span-2 p-5 rounded-2xl border shadow-sm flex justify-between items-center ${settings.darkMode ? "bg-slate-800 border-slate-700 text-slate-100" : "bg-white border-slate-100 text-slate-800"}`}>
                <div className="text-xs text-slate-400 italic">
                  Tabbatar ka danna wannan maɓallin don ajiye duk wasu canje-canje da kayi a saituna.
                </div>
                <button
                  type="button"
                  onClick={handleSaveSettings}
                  disabled={loadingSettings}
                  className="inline-flex items-center gap-2 px-6 py-3 bg-[#114B36] text-white rounded-xl text-sm font-semibold hover:bg-[#0B3525] transition shadow-lg shadow-[#114B36]/20"
                >
                  <Save className="w-4 h-4" />
                  {loadingSettings ? a("Saving…") : a("Save All Settings")}
                </button>
              </div>

              {/* 5. Change Password */}
              <div className={`md:col-span-2 rounded-2xl shadow-sm border p-6 space-y-4 ${settings.darkMode ? "bg-slate-800 border-slate-700" : "bg-white border-slate-100"}`}>
                <div className="flex items-center gap-2 border-b pb-3 dark:border-slate-700">
                  <Lock className="w-5 h-5 text-[#114B36]" />
                  <h3 className="font-bold text-lg">{a("Change Password")}</h3>
                </div>

                <form onSubmit={handlePasswordChange} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium mb-1">{a("Current Password")}</label>
                    <input
                      type="password"
                      required
                      value={settings.passwords.current}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          passwords: { ...settings.passwords, current: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 border rounded-xl text-sm dark:bg-slate-700 dark:border-slate-600 focus:outline-none focus:ring-2 focus:ring-[#C59B3B]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">{a("New Password")}</label>
                    <input
                      type="password"
                      required
                      value={settings.passwords.new}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          passwords: { ...settings.passwords, new: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 border rounded-xl text-sm dark:bg-slate-700 dark:border-slate-600 focus:outline-none focus:ring-2 focus:ring-[#C59B3B]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">{a("Confirm New Password")}</label>
                    <input
                      type="password"
                      required
                      value={settings.passwords.confirm}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          passwords: { ...settings.passwords, confirm: e.target.value },
                        })
                      }
                      className="w-full px-3 py-2 border rounded-xl text-sm dark:bg-slate-700 dark:border-slate-600 focus:outline-none focus:ring-2 focus:ring-[#C59B3B]"
                    />
                  </div>
                  <div className="sm:col-span-3 flex justify-end pt-2">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-2 bg-[#114B36] text-white px-5 py-2.5 rounded-xl text-sm font-medium hover:bg-[#0B3525] transition shadow-md shadow-[#114B36]/20"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      Canza Password
                    </button>
                  </div>
                </form>
              </div>

            </div>
          </div>
        )}

      </div>
    </div>
  );
}