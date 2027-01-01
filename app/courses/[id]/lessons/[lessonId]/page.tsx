"use client";

import T, { translateT } from "@/components/dashboard/T";
import { useLanguage } from "@/contexts/LanguageContext";

import { useEffect, useRef, useState } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import QuizTimer from "@/components/QuizTimer";
import BlockRenderer, { type ContentBlock } from "@/components/lessons/BlockRenderer";
import { AttachmentViewer } from "@/components/lessons/AttachmentViewer";
import BookmarkButton from "@/components/lessons/BookmarkButton";
export const dynamic = 'force-dynamic';
type Question = {
  id: string;
  type: "MULTIPLE_CHOICE" | "SHORT_ANSWER";
  prompt: string;
  options?: string[] | null;
  points: number;
};
type Quiz = { id: string; title: string; passingScore: number; timeLimitMinutes?: number | null; questions: Question[] };
type LessonData = {
  id: string;
  title: string;
  videoUrl?: string | null;
  audioUrl?: string | null;
  content?: string | null;
  attachments: { id: string; fileName: string; fileUrl: string }[];
  quiz: Quiz | null;
};

type LeaderboardEntry = {
  rank: number;
  studentName: string;
  percentage: number;
  score: number;
  maxScore: number;
  timeTakenSeconds: number | null;
  passed: boolean;
  isMe: boolean;
};

export default function LessonPlayerPage() {
  const { lang, t } = useLanguage();
  const { id: courseId, lessonId } = useParams<{ id: string; lessonId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const programCourseId = searchParams.get("programCourseId");


  const [lesson, setLesson] = useState<LessonData | null>(null);
  const [courseTitle, setCourseTitle] = useState("");
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [marking, setMarking] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [quizStarted, setQuizStarted] = useState(false);
  const elapsedRef = useRef(0);
  const [quizResult, setQuizResult] = useState<{
    score: number;
    maxScore: number;
    percentage: number;
    passed: boolean;
    autoSubmitted?: boolean;
  } | null>(null);
  const [submittingQuiz, setSubmittingQuiz] = useState(false);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[] | null>(null);
  const [nextLesson, setNextLesson] = useState<{ id: string; title: string; locked?: boolean } | null>(null);
  const [previousLesson, setPreviousLesson] = useState<{ id: string; title: string } | null>(null);
  // Rich content blocks (the "digital textbook" system) — a separate fetch
  // from /lesson because it's a separate, independently-editable resource.
  // Only published blocks come back for a student; a lesson with none
  // falls back to the legacy plain-text `lesson.content` below unchanged.
  const [blocks, setBlocks] = useState<ContentBlock[]>([]);

  // Progress heartbeat: reports how far into the video/audio the student
  // has gotten, throttled to once per ~15s of playback so it doesn't fire
  // on every timeupdate tick (which browsers fire several times a second).
  // Powers the "you're 70% through this lesson" reminder — see
  // lib/reminders.ts / app/api/lessons/[id]/progress.
  const lastHeartbeatRef = useRef(0);
  function reportProgress(currentTime: number, duration: number) {
    if (!duration || !Number.isFinite(duration)) return;
    const now = Date.now();
    if (now - lastHeartbeatRef.current < 15000) return;
    lastHeartbeatRef.current = now;
    const percent = Math.round((currentTime / duration) * 100);
    fetch(`/api/lessons/${lessonId}/progress${programCourseId ? `?programCourseId=${encodeURIComponent(programCourseId)}` : ""}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ progressPercent: percent }),
    }).catch(() => {
      // Fail soft — losing one heartbeat just delays the eventual reminder
      // by however long until the next successful one.
    });
  }

  useEffect(() => {
    fetch(`/api/lessons/${lessonId}${programCourseId ? `?programCourseId=${encodeURIComponent(programCourseId)}` : ""}`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || "Could not load lesson.");
        setLesson(data.lesson);
        setCourseTitle(data.course.title);
        setCompleted(data.completed);
        setNextLesson(data.nextLesson ?? null);
        setPreviousLesson(data.previousLesson ?? null);
      })
      .catch((e) => setError(e.message));

    fetch(`/api/lessons/${lessonId}/blocks${programCourseId ? `?programCourseId=${encodeURIComponent(programCourseId)}` : ""}`)
      .then((r) => r.json())
      .then((data) => setBlocks(data.blocks ?? []))
      .catch(() => {
        // Non-fatal — the lesson's video/audio/legacy content still render
        // fine with an empty block list.
      });
  }, [lessonId]);

  async function advanceToNextLesson() {
    try {
      const url = `/api/lessons/${lessonId}${programCourseId ? `?programCourseId=${encodeURIComponent(programCourseId)}` : ""}`;
      const res = await fetch(url);
      if (!res.ok) return;
      const data = await res.json();
      const next = data.nextLesson;
      setNextLesson(next ?? null);
      if (next && !next.locked) {
        const query = programCourseId ? `?programCourseId=${encodeURIComponent(programCourseId)}` : "";
        router.push(`/courses/${courseId}/lessons/${next.id}${query}`);
      }
    } catch { /* Completion remains saved if navigation refresh fails. */ }
  }

  async function markComplete() {
    setMarking(true);
    setFlash(null);
    setError(null);
    const res = await fetch(`/api/lessons/${lessonId}/complete${programCourseId ? `?programCourseId=${encodeURIComponent(programCourseId)}` : ""}`, { method: "POST" });
    const data = await res.json();
    setMarking(false);
    if (!res.ok) {
      setError(data.error || "Could not mark lesson complete.");
      return;
    }
    setCompleted(true);
    const parts: string[] = [];
    if (data.gamification) {
      parts.push(`+${data.gamification.pointsAwarded} points`, `${data.gamification.currentStreak}-day streak`);
    }
    if (data.certificateIssued) parts.push("🎓 Certificate earned! Check your dashboard.");
    setFlash(parts.join(" · ") || "Lesson marked complete.");
    void advanceToNextLesson();
  }

  async function submitQuiz(auto = false) {
    if (!lesson?.quiz) return;
    setSubmittingQuiz(true);
    setError(null);
    const res = await fetch(`/api/quizzes/${lesson.quiz.id}/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers, timeTakenSeconds: elapsedRef.current, autoSubmitted: auto, ...(programCourseId ? { programCourseId } : {}) }),
    });
    const data = await res.json();
    setSubmittingQuiz(false);
    if (!res.ok) {
      setError(data.error || "Could not submit quiz.");
      return;
    }
    setQuizResult(data.attempt);
    if (data.attempt.passed) {
      setCompleted(true);
      void advanceToNextLesson();
    }
    if (data.gamification) {
      const parts: string[] = [];
      if (data.attempt.passed) parts.push(`+${data.gamification.points} points`, `${data.gamification.currentStreak}-day streak`);
      if (data.certificateIssued) parts.push("🎓 Certificate earned! Check your dashboard.");
      if (parts.length) setFlash(parts.join(" · "));
    }
    fetch(`/api/quizzes/${lesson.quiz.id}/leaderboard`)
      .then((r) => r.json())
      .then((d) => setLeaderboard(d.leaderboard ?? null))
      .catch(() => {});
  }

  if (error && !lesson) {
    return (
      <section className="lux-page mx-auto max-w-3xl px-5 py-20 text-center">
        <p className="text-4xl">🔒</p>
        <p className="mt-4 text-ink/70">{error}</p>
        <Link href={`/courses/${courseId}${programCourseId ? `?programCourseId=${encodeURIComponent(programCourseId)}` : ""}`} className="mt-6 inline-block text-sm font-semibold text-emerald hover:text-deep">
          ← Back to course
        </Link>
      </section>
    );
  }
  if (!lesson) {
    return <section className="lux-page mx-auto max-w-5xl px-4 py-12 sm:px-6"><div aria-busy="true" aria-label="Loading lesson" className="premium-card space-y-5 p-6"><div className="luxury-skeleton h-4 w-28 rounded" /><div className="luxury-skeleton h-8 w-2/3 rounded" /><div className="luxury-skeleton aspect-video w-full rounded-2xl" /><div className="luxury-skeleton h-4 w-full rounded" /><div className="luxury-skeleton h-4 w-4/5 rounded" /></div></section>;
  }

  return (
    <section className="lux-page mx-auto w-full max-w-7xl px-4 py-7 sm:px-6 sm:py-9 lg:px-8">
      <div className="lux-page mx-auto max-w-5xl">
      <Link href={`/courses/${courseId}${programCourseId ? `?programCourseId=${encodeURIComponent(programCourseId)}` : ""}`} className="text-xs font-semibold text-emerald hover:text-deep">
        ← Back to {courseTitle}
      </Link>
      <div className="premium-card mt-4 flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
        <h1 className="font-display text-2xl font-semibold leading-tight tracking-tight text-deep sm:text-3xl">{lesson.title}</h1>
        <BookmarkButton lessonId={lesson.id} courseId={courseId} />
      </div>

      {flash && (
        <div className="mt-4 rounded-xl2 border border-gold/40 bg-cream p-4 text-sm font-medium text-deep">
          {flash}
        </div>
      )}
      {error && <p className="mt-4 text-sm text-red-600"><T k={error} /></p>}

      {lesson.videoUrl && (
        <div className="mt-6 aspect-video overflow-hidden rounded-2xl border border-[#102d27]/10 bg-[#071a17] shadow-[0_22px_55px_-30px_rgba(16,45,39,.65)]">
          <video
            src={lesson.videoUrl}
            controls
            className="h-full w-full"
            onTimeUpdate={(e) => reportProgress(e.currentTarget.currentTime, e.currentTarget.duration)}
            onEnded={(e) => reportProgress(e.currentTarget.duration, e.currentTarget.duration)}
          />
        </div>
      )}

      {lesson.audioUrl && (
        <div className="premium-card mt-6 rounded-2xl p-4 shadow-sm sm:p-5">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gold">🎙️ <T k="Lesson Recording" /></p>
          <audio
            src={lesson.audioUrl}
            controls
            className="w-full"
            preload="metadata"
            onTimeUpdate={(e) => reportProgress(e.currentTarget.currentTime, e.currentTarget.duration)}
            onEnded={(e) => reportProgress(e.currentTarget.duration, e.currentTarget.duration)}
          />
        </div>
      )}

      {blocks.length > 0 && (
        <div className="mt-6">
          <BlockRenderer blocks={blocks} />
        </div>
      )}

      {lesson.content && (
        <div
          dir="auto"
          className="premium-card mt-6 whitespace-pre-wrap rounded-2xl p-6 text-sm leading-8 text-ink/80 shadow-sm sm:p-8"
        >
          {lesson.content}
        </div>
      )}

      {lesson.attachments.length > 0 && (
        <div className="mt-6">
          <h2 className="font-display text-lg font-semibold text-deep"><T k="Attachments" /></h2>
          <div className="mt-2 space-y-3">
            {lesson.attachments.map((a) => (
              <AttachmentViewer key={a.id} fileName={a.fileName} fileUrl={a.fileUrl} />
            ))}
          </div>
        </div>
      )}

      <div className="mt-8">
        {completed ? (
          <span className="rounded-full bg-emerald/10 px-5 py-2.5 text-sm font-semibold text-emerald">
            ✓ Lesson completed
          </span>
        ) : lesson.quiz ? (
          <p className="text-sm text-ink/60">
            This lesson has a quiz — pass it below to mark the lesson complete.
          </p>
        ) : (
          <button
            onClick={markComplete}
            disabled={marking}
            className="focus-ring rounded-full bg-emerald px-6 py-3 text-sm font-semibold text-white hover:bg-deep disabled:opacity-60"
          >
            {marking ? "Saving…" : "Mark Lesson Complete"}
          </button>
        )}
      </div>

      {(previousLesson || nextLesson) && (
        <div className="mt-6 flex items-center justify-between gap-3 border-t border-deep/10 pt-6">
          {previousLesson ? (
            <Link
              href={`/courses/${courseId}/lessons/${previousLesson.id}${programCourseId ? `?programCourseId=${encodeURIComponent(programCourseId)}` : ""}`}
              className="focus-ring flex min-w-0 flex-1 items-center gap-2 rounded-xl2 border border-deep/10 bg-white px-4 py-3 text-sm hover:border-emerald"
            >
              <span aria-hidden>←</span>
              <span className="min-w-0">
                <span className="block text-xs text-ink/45"><T k="Previous" /></span>
                <span className="block truncate font-semibold text-deep">{previousLesson.title}</span>
              </span>
            </Link>
          ) : (
            <span className="flex-1" />
          )}
          {nextLesson ? (
            nextLesson.locked ? (
              <span
                className="flex min-w-0 flex-1 cursor-not-allowed items-center justify-end gap-2 rounded-xl2 border border-deep/10 bg-cream px-4 py-3 text-right text-sm text-ink/40"
                title={translateT("Complete this lesson first to unlock the next one", lang)}
              >
                <span className="min-w-0">
                  <span className="block text-xs text-ink/40"><T k="Next Lesson" /></span>
                  <span className="block truncate font-semibold">{nextLesson.title}</span>
                </span>
                <span aria-hidden>🔒</span>
              </span>
            ) : (
              <Link
                href={`/courses/${courseId}/lessons/${nextLesson.id}${programCourseId ? `?programCourseId=${encodeURIComponent(programCourseId)}` : ""}`}
                className="focus-ring flex min-w-0 flex-1 items-center justify-end gap-2 rounded-xl2 border border-deep/10 bg-white px-4 py-3 text-right text-sm hover:border-emerald"
              >
                <span className="min-w-0">
                  <span className="block text-xs text-ink/45">Next Lesson</span>
                  <span className="block truncate font-semibold text-deep">{nextLesson.title}</span>
                </span>
                <span aria-hidden>→</span>
              </Link>
            )
          ) : (
            <span className="flex-1" />
          )}
        </div>
      )}

      {lesson.quiz && (
        <div className="premium-card mt-10 rounded-2xl p-5 shadow-sm sm:p-7">
          <h2 className="font-display text-lg font-semibold text-deep">{lesson.quiz.title}</h2>
          <p className="mt-1 text-xs text-ink/50">
            Passing score: {lesson.quiz.passingScore}%
            {lesson.quiz.timeLimitMinutes ? ` · Time limit: ${lesson.quiz.timeLimitMinutes} min` : ""}
          </p>

          {quizResult ? (
            <div className="mt-4 space-y-6">
              <div
                className="rounded-lg border p-4"
                style={{ borderColor: quizResult.passed ? "#1C6B4F" : "#ef4444" }}
              >
                <p
                  className="text-sm font-semibold"
                  style={{ color: quizResult.passed ? "#1C6B4F" : "#ef4444" }}
                >
                  {quizResult.passed ? `✓ ${t("passed")}` : `✕ ${t("notPassed")}`} — {quizResult.score}/{quizResult.maxScore} (
                  {quizResult.percentage}%)
                </p>
                {quizResult.autoSubmitted && (
                  <p className="mt-1 text-xs font-medium text-amber-600">⏱️ {t("timeUp")}</p>
                )}
                {!quizResult.passed && (
                  <button
                    onClick={() => {
                      setQuizResult(null);
                      setAnswers({});
                      setQuizStarted(false);
                      elapsedRef.current = 0;
                    }}
                    className="focus-ring mt-3 text-xs font-semibold text-emerald hover:text-deep"
                  >
                    {t("tryAgain")} →
                  </button>
                )}
              </div>

              {leaderboard && leaderboard.length > 0 && (
                <div>
                  <h3 className="font-display text-sm font-semibold text-deep">🏆 {t("studentRanking")}</h3>
                  <ol className="mt-2 space-y-1.5">
                    {leaderboard.slice(0, 10).map((entry) => (
                      <li
                        key={entry.rank}
                        className={`flex items-center justify-between rounded-lg px-3 py-2 text-sm ${
                          entry.isMe ? "bg-gold/10 font-semibold text-deep" : "text-ink/70"
                        }`}
                      >
                        <span>
                          #{entry.rank} {entry.studentName} {entry.isMe && "(You)"}
                        </span>
                        <span className="tabular-nums">
                          {entry.percentage}%
                          {entry.timeTakenSeconds != null && (
                            <span className="ml-2 text-xs text-ink/40">
                              {Math.floor(entry.timeTakenSeconds / 60)}m {entry.timeTakenSeconds % 60}s
                            </span>
                          )}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          ) : !quizStarted && lesson.quiz.timeLimitMinutes ? (
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              <p className="font-semibold">⏱️ This quiz is timed: {lesson.quiz.timeLimitMinutes} minutes.</p>
              <p className="mt-1">Once you start, the countdown begins immediately and auto-submits your answers when it hits zero.</p>
              <button
                onClick={() => setQuizStarted(true)}
                className="focus-ring mt-3 rounded-full bg-deep px-5 py-2 text-xs font-semibold text-white hover:bg-emerald"
              >
                {t("startQuiz")}
              </button>
            </div>
          ) : (
            <div className="mt-4 space-y-5">
              {lesson.quiz.timeLimitMinutes && (
                <QuizTimer
                  timeLimitMinutes={lesson.quiz.timeLimitMinutes}
                  onTick={(s) => {
                    elapsedRef.current = s;
                  }}
                  onExpire={() => submitQuiz(true)}
                />
              )}
              {lesson.quiz.questions.map((q, i) => (
                <div key={q.id}>
                  <p className="text-sm font-medium text-ink/80">
                    {i + 1}. {q.prompt}
                  </p>
                  {q.type === "MULTIPLE_CHOICE" && q.options ? (
                    <div className="mt-2 space-y-1.5">
                      {q.options.map((opt) => (
                        <label key={opt} className="flex items-center gap-2 text-sm text-ink/70">
                          <input
                            type="radio"
                            name={q.id}
                            value={opt}
                            checked={answers[q.id] === opt}
                            onChange={() => setAnswers((a) => ({ ...a, [q.id]: opt }))}
                          />
                          {opt}
                        </label>
                      ))}
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={answers[q.id] ?? ""}
                      onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                      className="focus-ring mt-2 w-full rounded-lg border border-deep/15 px-3 py-2 text-sm"
                      placeholder={translateT("Your answer", lang)}
                    />
                  )}
                </div>
              ))}
              <button
                onClick={() => submitQuiz(false)}
                disabled={submittingQuiz}
                className="focus-ring rounded-full bg-gold px-6 py-2.5 text-sm font-semibold text-deep hover:bg-goldLight disabled:opacity-60"
              >
                {submittingQuiz ? t("submitting") : t("submitQuiz")}
              </button>
            </div>
          )}
        </div>
      )}
      </div>
    </section>
  );
}
