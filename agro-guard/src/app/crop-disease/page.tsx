"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import RequireAuth from "@/components/auth/RequireAuth";
import SourceList from "@/components/common/SourceList";
import { useAuth } from "@/contexts/AuthContext";
import type { Source } from "@/lib/rag/answer";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Leaf, Lightbulb, Loader2, Upload } from "lucide-react";

type Suggestion = {
  name?: string;
  probability?: number;
  wiki_url?: string;
};

type KindwiseResult = {
  result?: {
    crop?: { suggestions?: Suggestion[] };
    disease?: { suggestions?: Suggestion[] };
  };
};

function formatProb(p: number | undefined) {
  if (p == null || Number.isNaN(p)) return "—";
  const pct = p <= 1 ? p * 100 : p;
  return `${Math.round(pct * 10) / 10}%`;
}

export default function CropDiseasePage() {
  return (
    <RequireAuth>
      <CropDisease />
    </RequireAuth>
  );
}

function CropDisease() {
  const { token } = useAuth();
  const [sources, setSources] = useState<Source[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<KindwiseResult | null>(null);
  const [solutionMd, setSolutionMd] = useState<string | null>(null);
  const [solutionLoading, setSolutionLoading] = useState(false);
  const [solutionError, setSolutionError] = useState<string | null>(null);

  const fetchSolutions = useCallback(async (data: KindwiseResult) => {
    const crops = (data.result?.crop?.suggestions ?? [])
      .map((s) => ({ name: s.name }))
      .filter((c) => c.name && String(c.name).trim().length > 0);
    const diseases = (data.result?.disease?.suggestions ?? []).map((s) => ({
      name: s.name,
      probability: s.probability,
    })).filter((d) => d.name && String(d.name).trim().length > 0);

    if (crops.length === 0 && diseases.length === 0) {
      setSolutionMd(null);
      setSolutionError(null);
      return;
    }

    setSolutionLoading(true);
    setSolutionError(null);
    setSolutionMd(null);
    try {
      const res = await fetch("/api/ai/crop-disease-solutions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ crops, diseases }),
      });
      const json: { markdown?: string; sources?: Source[]; error?: string } = await res.json();
      if (!res.ok) {
        setSolutionError(json.error ?? "Could not load advice.");
        return;
      }
      setSolutionMd(json.markdown ?? "");
      setSources(json.sources ?? []);
    } catch {
      setSolutionError("Network error while loading treatment advice.");
    } finally {
      setSolutionLoading(false);
    }
  }, [token]);

  const onFile = useCallback((f: File | null) => {
    setError(null);
    setResult(null);
    setSolutionMd(null);
    setSolutionError(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    if (!f || !f.type.startsWith("image/")) {
      setFile(null);
      if (f) setError("Please choose an image file.");
      return;
    }
    setFile(f);
    setPreviewUrl(URL.createObjectURL(f));
  }, [previewUrl]);

  const analyze = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);
    setResult(null);
    setSolutionMd(null);
    setSolutionError(null);
    try {
      const fd = new FormData();
      fd.set("file", file);
      const res = await fetch("/api/crop-health", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(typeof data?.error === "string" ? data.error : "Analysis failed.");
        return;
      }
      const kind = data as KindwiseResult;
      setResult(kind);
      void fetchSolutions(kind);
    } catch {
      setError("Network error. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const cropSuggestions = result?.result?.crop?.suggestions ?? [];
  const diseaseSuggestions = result?.result?.disease?.suggestions ?? [];

  return (
    <>
      <Header />
      <div className="min-h-screen bg-quaternary pt-36 pb-20">
        <div className="max-w-4xl mx-auto px-6">
          <nav className="text-sm text-secondary mb-6">
            <Link href="/" className="hover:text-tertiary transition-colors">
              Home
            </Link>
            <span className="mx-2 text-secondary/50">/</span>
            <span className="text-primary font-medium">Crop disease detection</span>
          </nav>

          <h1 className="text-4xl sm:text-5xl font-extrabold text-primary mb-3 tracking-tight">
            Crop disease detection
          </h1>
          <p className="text-secondary text-lg max-w-2xl leading-relaxed">
            Upload a clear photo of a leaf or plant. Your photo is sent to Kindwise crop.health,
            an outside service, which suggests likely crops and diseases.
          </p>
          <div className="h-1.5 w-52 bg-gradient-to-r from-tertiary to-secondary rounded-full mt-5" />

          <div className="mt-10 bg-white rounded-3xl shadow-lg border border-tertiary/30 p-6 md:p-8">
            <div className="flex flex-col md:flex-row gap-8">
              <div className="flex-1">
                <label
                  htmlFor="crop-image"
                  className="flex flex-col items-center justify-center min-h-[220px] rounded-2xl border-2 border-dashed border-tertiary/40 bg-quaternary/50 hover:border-tertiary hover:bg-quaternary transition-colors cursor-pointer p-6"
                >
                  <input
                    id="crop-image"
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => onFile(e.target.files?.[0] ?? null)}
                  />
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary to-secondary shadow-md flex items-center justify-center mb-4">
                    <Upload className="text-white" size={28} />
                  </div>
                  <span className="text-primary font-semibold text-center">
                    Click to upload or drag an image here
                  </span>
                  <span className="text-secondary/80 text-sm mt-2 text-center">
                    JPEG, PNG, or WebP — one plant in frame works best
                  </span>
                </label>

                {previewUrl && (
                  <div className="mt-6 w-full aspect-video rounded-xl overflow-hidden border border-tertiary/20 bg-black/5 flex items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element -- blob: preview URL */}
                    <img
                      src={previewUrl}
                      alt="Preview"
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                )}

                <button
                  type="button"
                  disabled={!file || loading}
                  onClick={analyze}
                  className="mt-6 w-full md:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-secondary text-white font-semibold px-8 py-3.5 shadow-md hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
                >
                  {loading ? (
                    <>
                      <Loader2 className="animate-spin" size={22} />
                      Analyzing…
                    </>
                  ) : (
                    <>
                      <Leaf size={22} />
                      Analyze image
                    </>
                  )}
                </button>
              </div>
            </div>

            {error && (
              <p className="mt-6 text-red-600 text-sm font-medium bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                {error}
              </p>
            )}

            {(cropSuggestions.length > 0 || diseaseSuggestions.length > 0) && (
              <div className="mt-8 grid md:grid-cols-2 gap-6">
                <div className="rounded-2xl border border-tertiary/25 bg-gradient-to-br from-white to-quaternary/40 p-5">
                  <h2 className="text-lg font-bold text-primary mb-3">Crop suggestions</h2>
                  {cropSuggestions.length === 0 ? (
                    <p className="text-secondary text-sm">No crop match returned.</p>
                  ) : (
                    <ul className="space-y-2">
                      {cropSuggestions.map((s, i) => (
                        <li
                          key={`c-${i}`}
                          className="flex justify-between gap-3 text-sm border-b border-tertiary/15 pb-2 last:border-0"
                        >
                          <span className="text-primary font-medium">{s.name ?? "Unknown"}</span>
                          <span className="text-secondary shrink-0">{formatProb(s.probability)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="rounded-2xl border border-tertiary/25 bg-gradient-to-br from-white to-quaternary/40 p-5">
                  <h2 className="text-lg font-bold text-primary mb-3">Disease suggestions</h2>
                  {diseaseSuggestions.length === 0 ? (
                    <p className="text-secondary text-sm">No disease match returned.</p>
                  ) : (
                    <ul className="space-y-2">
                      {diseaseSuggestions.map((s, i) => (
                        <li
                          key={`d-${i}`}
                          className="flex flex-col gap-1 text-sm border-b border-tertiary/15 pb-2 last:border-0"
                        >
                          <div className="flex justify-between gap-3">
                            <span className="text-primary font-medium">{s.name ?? "Unknown"}</span>
                            <span className="text-secondary shrink-0">{formatProb(s.probability)}</span>
                          </div>
                          {s.wiki_url && (
                            <a
                              href={s.wiki_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-tertiary text-xs hover:underline"
                            >
                              Learn more
                            </a>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </div>

          {(solutionLoading || solutionMd || solutionError) && (
            <div className="mt-8 bg-white rounded-3xl shadow-lg border border-tertiary/30 p-6 md:p-8">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 shadow-md flex items-center justify-center shrink-0">
                  <Lightbulb className="text-white" size={24} />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-primary">
                    Treatment and management advice
                  </h2>
                  <p className="text-secondary text-sm">
                    Written from the document library, with sources.
                  </p>
                </div>
              </div>

              {solutionLoading && (
                <div className="flex items-center gap-3 text-secondary py-2">
                  <Loader2 className="animate-spin shrink-0" size={22} />
                  <span>Preparing tailored guidance…</span>
                </div>
              )}

              {solutionError && !solutionLoading && (
                <p className="text-red-600 text-sm font-medium bg-red-50 border border-red-200 rounded-xl px-4 py-3">
                  {solutionError}
                </p>
              )}

              {solutionMd && !solutionLoading && (
                <div
                  className="rounded-2xl border border-tertiary/25 bg-gradient-to-br from-white to-quaternary/30 p-5 md:p-6 text-secondary text-sm leading-relaxed
                  [&_h2]:text-primary [&_h2]:text-lg [&_h2]:font-bold [&_h2]:mt-6 [&_h2]:mb-2 [&_h2]:first:mt-0
                  [&_h3]:text-primary [&_h3]:font-semibold [&_h3]:mt-4 [&_h3]:mb-2
                  [&_p]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 [&_li]:mb-1.5
                  [&_a]:text-tertiary [&_a]:underline hover:[&_a]:text-secondary
                  [&_strong]:text-primary"
                >
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {solutionMd}
                  </ReactMarkdown>
                  <SourceList sources={sources} />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      <Footer />
    </>
  );
}
