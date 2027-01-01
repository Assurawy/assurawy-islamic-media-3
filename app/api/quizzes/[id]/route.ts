import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession, requireRole } from "@/lib/session";
export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }

  const quiz = await prisma.quiz.findUnique({
    where: { id: params.id },
    include: {
      questions: { orderBy: { order: "asc" } },
      lesson: { include: { module: { include: { course: true } } } },
    },
  });
  if (!quiz) {
    return NextResponse.json({ error: "Quiz not found." }, { status: 404 });
  }

  const course = quiz.lesson.module.course;
  const isOwnerOrAdmin =
    session.role === "ADMIN" ||
    (session.role === "TEACHER" && course.teacherId === session.sub);

  if (session.role === "STUDENT") {
    const enrollment = await prisma.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId: session.sub,
          courseId: course.id,
        },
      },
      select: { id: true },
    });
    if (!enrollment) {
      return NextResponse.json({ error: "You are not enrolled in this course." }, { status: 403 });
    }
  } else if (!isOwnerOrAdmin) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  // Correct answers are returned only to the course owner or an administrator.
  const questions = isOwnerOrAdmin
    ? quiz.questions
    : quiz.questions.map(({ correctAnswer, ...q }) => q);

  return NextResponse.json({
    quiz: {
      id: quiz.id,
      title: quiz.title,
      passingScore: quiz.passingScore,
      timeLimitMinutes: quiz.timeLimitMinutes,
      questions,
    },
  });
}

type QuestionInput = {
  id?: string;
  type: "MULTIPLE_CHOICE" | "SHORT_ANSWER";
  prompt: string;
  options?: string[];
  correctAnswer: string;
  points?: number;
};

export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requireRole(["TEACHER", "ADMIN"]);
  if (!session) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  const quiz = await prisma.quiz.findUnique({
    where: { id: params.id },
    include: {
      lesson: { include: { module: { include: { course: true } } } },
      questions: { orderBy: { order: "asc" } },
    },
  });
  if (!quiz) return NextResponse.json({ error: "Quiz not found." }, { status: 404 });

  const isOwner =
    session.role === "ADMIN" ||
    (session.role === "TEACHER" && quiz.lesson.module.course.teacherId === session.sub);
  if (!isOwner) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ error: "A valid quiz update is required." }, { status: 400 });
  }
  const { title, passingScore, timeLimitMinutes, questions } = body as {
    title?: unknown;
    passingScore?: unknown;
    timeLimitMinutes?: unknown;
    questions?: unknown;
  };

  if (title !== undefined && (typeof title !== "string" || !title.trim() || title.length > 200)) {
    return NextResponse.json({ error: "Quiz title must be between 1 and 200 characters." }, { status: 400 });
  }
  if (passingScore !== undefined && (!Number.isInteger(passingScore) || Number(passingScore) < 0 || Number(passingScore) > 100)) {
    return NextResponse.json({ error: "Passing score must be a whole number from 0 to 100." }, { status: 400 });
  }
  if (timeLimitMinutes !== undefined && timeLimitMinutes !== null &&
      (!Number.isInteger(timeLimitMinutes) || Number(timeLimitMinutes) < 1 || Number(timeLimitMinutes) > 1440)) {
    return NextResponse.json({ error: "Time limit must be between 1 and 1440 minutes, or empty." }, { status: 400 });
  }

  let normalizedQuestions: QuestionInput[] | undefined;
  if (questions !== undefined) {
    if (!Array.isArray(questions) || questions.length < 1 || questions.length > 100) {
      return NextResponse.json({ error: "A quiz must contain between 1 and 100 questions." }, { status: 400 });
    }
    normalizedQuestions = [];
    for (const raw of questions) {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        return NextResponse.json({ error: "Invalid question data." }, { status: 400 });
      }
      const q = raw as QuestionInput;
      if (!["MULTIPLE_CHOICE", "SHORT_ANSWER"].includes(q.type) ||
          typeof q.prompt !== "string" || !q.prompt.trim() || q.prompt.length > 5000 ||
          typeof q.correctAnswer !== "string" || !q.correctAnswer.trim() || q.correctAnswer.length > 5000 ||
          (q.points !== undefined && (!Number.isInteger(q.points) || q.points < 1 || q.points > 1000)) ||
          (q.type === "MULTIPLE_CHOICE" &&
            (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > 10 ||
             q.options.some((option) => typeof option !== "string" || !option.trim() || option.length > 1000) ||
             !q.options.includes(q.correctAnswer)))) {
        return NextResponse.json({ error: "Please check each question, its options, answer and points." }, { status: 400 });
      }
      normalizedQuestions.push(q);
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (normalizedQuestions) {
      const attempts = await tx.quizAttempt.count({ where: { quizId: params.id } });
      const current = quiz.questions;
      const sameQuestions =
        normalizedQuestions.length === current.length &&
        normalizedQuestions.every((q, index) => {
          const old = current[index];
          const oldOptions = Array.isArray(old.options) ? old.options : [];
          const nextOptions = q.type === "MULTIPLE_CHOICE" ? (q.options ?? []) : [];
          return q.id === old.id &&
            q.type === old.type &&
            q.prompt === old.prompt &&
            q.correctAnswer === old.correctAnswer &&
            (q.points ?? 1) === old.points &&
            JSON.stringify(oldOptions) === JSON.stringify(nextOptions);
        });

      // QuizAttempt.answers stores question IDs. Replacing or changing those
      // questions after students have attempted the quiz would corrupt the
      // meaning of their historical answers and scores.
      if (attempts > 0 && !sameQuestions) {
        throw new Error("QUIZ_QUESTIONS_LOCKED");
      }

      if (attempts === 0) {
        const existingIds = new Set(current.map((q) => q.id));
        const submittedIds = normalizedQuestions.filter((q) => q.id).map((q) => q.id as string);
        if (submittedIds.some((id) => !existingIds.has(id)) || new Set(submittedIds).size !== submittedIds.length) {
          throw new Error("INVALID_QUESTION_ID");
        }

        const keepIds = new Set(submittedIds);
        await tx.question.deleteMany({
          where: { quizId: params.id, ...(keepIds.size ? { id: { notIn: [...keepIds] } } : {}) },
        });

        for (let index = 0; index < normalizedQuestions.length; index++) {
          const q = normalizedQuestions[index];
          const data = {
            type: q.type,
            prompt: q.prompt.trim(),
            options: q.type === "MULTIPLE_CHOICE" ? (q.options ?? []) : undefined,
            correctAnswer: q.correctAnswer.trim(),
            points: q.points ?? 1,
            order: index + 1,
          };
          if (q.id) {
            await tx.question.update({ where: { id: q.id }, data });
          } else {
            await tx.question.create({ data: { ...data, quizId: params.id } });
          }
        }
      }
    }

    return tx.quiz.update({
      where: { id: params.id },
      data: {
        title: typeof title === "string" ? title.trim() : undefined,
        passingScore: typeof passingScore === "number" ? passingScore : undefined,
        timeLimitMinutes: timeLimitMinutes === null
          ? null
          : typeof timeLimitMinutes === "number"
            ? timeLimitMinutes
            : undefined,
      },
      include: { questions: { orderBy: { order: "asc" } } },
    });
  }).catch((error) => {
    if (error instanceof Error && error.message === "QUIZ_QUESTIONS_LOCKED") return null;
    if (error instanceof Error && error.message === "INVALID_QUESTION_ID") return "INVALID_QUESTION_ID" as const;
    throw error;
  });

  if (updated === null) {
    return NextResponse.json({
      error: "Students have already attempted this quiz. Its questions and answers are locked to protect their result history. You can still change the quiz title, passing score and time limit.",
    }, { status: 409 });
  }
  if (updated === "INVALID_QUESTION_ID") {
    return NextResponse.json({ error: "One or more question IDs do not belong to this quiz. Reload the quiz and try again." }, { status: 400 });
  }

  return NextResponse.json({ quiz: updated });
}

export async function DELETE(_req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const session = await requireRole(["TEACHER", "ADMIN"]);
  if (!session) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  const quiz = await prisma.quiz.findUnique({
    where: { id: params.id },
    include: { lesson: { include: { module: { include: { course: true } } } } },
  });
  if (!quiz) return NextResponse.json({ error: "Quiz not found." }, { status: 404 });

  const isOwner =
    session.role === "ADMIN" ||
    (session.role === "TEACHER" && quiz.lesson.module.course.teacherId === session.sub);
  if (!isOwner) return NextResponse.json({ error: "Forbidden." }, { status: 403 });

  await prisma.quiz.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
