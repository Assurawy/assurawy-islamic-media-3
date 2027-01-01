"use client";

import { useEffect, useState } from "react";
import { Check, Eye, Loader2, Award } from "lucide-react";

const templates = [
  { id: "classic-emerald", name: "Navy & Gold Course", description: "Formal navy title banner, gold geometric corners, course ribbon, embossed seal and director signature.", style: "classic" },
  { id: "royal-midnight", name: "Royal Midnight", description: "Midnight navy and antique gold with a formal ivory centre.", style: "royal" },
  { id: "minimal-editorial", name: "Minimal Editorial", description: "Quiet white space, charcoal hairline and a refined emerald accent.", style: "minimal" },
  { id: "andalusian-arch", name: "Andalusian Arch", description: "Parchment, pointed arch geometry and teal-gold detailing.", style: "andalusian" },
  { id: "ivory-crest", name: "Ivory Crest", description: "Warm ivory, circular crest watermark and a dignified green identity.", style: "ivory" },
  { id: "obsidian-gold", name: "Obsidian Gold", description: "Charcoal institutional panel, gold divider and ivory certificate field.", style: "obsidian" },
] as const;

export default function CertificateTemplates() {
  const [active, setActive] = useState("classic-emerald");
  const [programTitle, setProgramTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => r.ok ? r.json() : Promise.reject(new Error("Could not load certificate settings")))
      .then((data) => {
        setActive(data.activeCertificateTemplate || "classic-emerald");
        setProgramTitle(data.certificateProgramTitle || "");
      })
      .catch(() => setNotice("Certificate settings could not be loaded."))
      .finally(() => setLoading(false));
  }, []);

  async function save(nextTemplate = active, nextTitle = programTitle) {
    const previousTemplate = active;
    const previousTitle = programTitle;
    setActive(nextTemplate);
    setProgramTitle(nextTitle);
    setSaving(true);
    setNotice("");
    try {
      const response = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          activeCertificateTemplate: nextTemplate,
          certificateProgramTitle: nextTitle.trim() || null,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Unable to save certificate settings.");
      setActive(data.activeCertificateTemplate || nextTemplate);
      setProgramTitle(data.certificateProgramTitle || "");
      setNotice("Certificate template settings saved.");
    } catch (error) {
      setActive(previousTemplate);
      setProgramTitle(previousTitle);
      setNotice(error instanceof Error ? error.message : "Unable to save certificate settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-5 rounded-2xl border border-emerald-900/10 bg-white p-4 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-emerald-900/10 pb-4">
        <div className="flex items-start gap-3">
          <span className="rounded-xl bg-emerald-50 p-2.5 text-emerald-800"><Award className="h-5 w-5" /></span>
          <div>
            <h2 className="text-lg font-bold text-gray-900">Certificate Templates</h2>
            <p className="mt-1 max-w-2xl text-sm text-gray-500">Choose the academy’s standard A4 landscape certificate design. New downloads use the active template.</p>
          </div>
        </div>
        {loading && <Loader2 className="h-5 w-5 animate-spin text-emerald-700" />}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {templates.map((template) => {
          const selected = active === template.id;
          return (
            <article key={template.id} className={`overflow-hidden rounded-xl border transition ${selected ? "border-emerald-700 ring-2 ring-emerald-700/10" : "border-gray-200 hover:border-emerald-300"}`}>
              <div className={`relative aspect-[297/210] overflow-hidden p-3 ${template.style === "royal" ? "bg-[#101b31]" : template.style === "obsidian" ? "bg-[#171b19]" : "bg-[#f8f4e9]"}`}>
                <div className={`relative flex h-full flex-col items-center justify-center border p-2 text-center ${template.style === "royal" ? "border-[#c9a34b] bg-[#faf6ed] text-[#17243b]" : template.style === "minimal" ? "border-[#343a36] bg-white text-[#252a27]" : template.style === "obsidian" ? "ml-[22%] border-[#c9a34b] bg-[#faf6ed] text-[#252a27]" : "border-[#b28a37] text-[#164633]"}`}>
                  {template.style === "classic" && <div className="absolute inset-1 border border-[#b28a37]/60" />}
                  {template.style === "andalusian" && <div className="absolute left-1/2 top-1 h-5 w-16 -translate-x-1/2 rounded-t-full border border-b-0 border-[#b28a37]" />}
                  {template.style === "ivory" && <div className="absolute left-1/2 top-1/2 h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#b28a37]/30" />}
                  <span className="relative text-[6px] font-semibold tracking-[0.22em]">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</span>
                  <span className="relative mt-1 text-[6px] font-bold tracking-[0.16em]">ASSURAWY ISLAMIC MEDIA</span>
                  <span className="relative mt-1 text-[7px] font-serif font-bold tracking-wide">CERTIFICATE OF COMPLETION</span>
                  <span className="relative mt-2 max-w-full truncate font-serif text-[13px] font-bold tracking-wide">SAUDAT BASHIR SULAIMAN</span>
                  <span className="relative mt-1 text-[6px]">Diploma in Islamic Education</span>
                  <span className="relative mt-2 h-px w-3/4 bg-[#b28a37]" />
                  <span className="relative mt-2 text-[5px] opacity-70">ACADEMIC AFFAIRS  •  DIRECTOR</span>
                  <span className="relative mt-1 text-[5px] opacity-60">CERTIFICATE ID  •  VERIFY ONLINE</span>
                </div>
              </div>
              <div className="space-y-2 p-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-gray-900">{template.name}</h3>
                  {selected && <span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-800">Active Template</span>}
                </div>
                <p className="min-h-10 text-xs leading-5 text-gray-500">{template.description}</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={loading || saving || selected} onClick={() => save(template.id)} className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-800 px-3 py-2 text-xs font-semibold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50">
                    {saving && active === template.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                    {selected ? "Currently Active" : "Set as Active"}
                  </button>
                  <a href={`/api/admin/certificates/preview?template=${template.id}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50">
                    <Eye className="h-3.5 w-3.5" /> Preview PDF
                  </a>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <div className="grid gap-3 rounded-xl border border-gray-200 bg-[#faf8f2] p-4 sm:grid-cols-[1fr_auto] sm:items-end">
        <label className="block">
          <span className="text-sm font-semibold text-gray-800">Optional programme / course title override</span>
          <span className="mt-1 block text-xs text-gray-500">Leave blank to use each certificate’s original course title. This affects the display title, not stored certificate records.</span>
          <input value={programTitle} onChange={(e) => setProgramTitle(e.target.value)} maxLength={140} placeholder="e.g. Diploma in Islamic Education" className="mt-2 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10" />
        </label>
        <button type="button" disabled={saving || loading} onClick={() => save()} className="min-h-10 rounded-lg border border-emerald-800 px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-50">{saving ? "Saving…" : "Save title override"}</button>
      </div>
      {notice && <p role="status" className="text-xs text-gray-600">{notice}</p>}
      <p className="text-[11px] leading-5 text-gray-400">PDF text and decorative artwork are vector-based for crisp printing. The verification square is currently a visual placeholder; it is not a scannable QR code.</p>
    </section>
  );
}
