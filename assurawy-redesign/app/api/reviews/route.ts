import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
export const dynamic = 'force-dynamic';

// Public — used by the home page to show real student testimonials
// instead of fabricated ones. Only reviews with actual written text and a
// high rating are worth surfacing as a testimonial; short/no-comment
// ratings are still stored but aren't shown here.
export async function GET() {
  const reviews = await prisma.courseReview.findMany({
    where: { review: { not: null }, rating: { gte: 4 } },
    orderBy: { createdAt: "desc" },
    take: 6,
    include: {
      student: { select: { name: true } },
      course: { select: { title: true } },
    },
  });

  return NextResponse.json({
    reviews: reviews.map((r) => ({
      id: r.id,
      name: r.student.name,
      courseTitle: r.course.title,
      quote: r.review,
      rating: r.rating,
    })),
  });
}

// POST - Kara Review / Rating sabo
// Previously took `studentId` directly from the request body with no
// session check — anyone could post or overwrite a review under any other
// student's identity. Now always uses the caller's own session id, and
// requires they actually be enrolled in the course first.
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Please log in to leave a review." }, { status: 401 });
  }

  try {
    const { courseId, rating, review } = await req.json();
    const studentId = session.sub;

    if (!courseId || !rating) {
      return NextResponse.json(
        { error: "Ranakun courseId da rating suna da buƙata" },
        { status: 400 }
      );
    }

    const ratingNum = Number(rating);
    if (!Number.isFinite(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      return NextResponse.json({ error: "Rating dole ya kasance tsakanin 1 zuwa 5." }, { status: 400 });
    }

    const enrollment = await prisma.enrollment.findUnique({
      where: { studentId_courseId: { studentId, courseId } },
    });
    if (!enrollment) {
      return NextResponse.json(
        { error: "Dole ka yi rajista a wannan darasi kafin ka rubuta sharhi." },
        { status: 403 }
      );
    }

    const newReview = await prisma.courseReview.upsert({
      where: {
        courseId_studentId: {
          courseId,
          studentId,
        },
      },
      update: {
        rating: ratingNum,
        review: review || null,
      },
      create: {
        courseId,
        studentId,
        rating: ratingNum,
        review: review || null,
      },
    });

    return NextResponse.json(newReview);
  } catch (error) {
    console.error("Kuskure wajen adana review:", error);
    return NextResponse.json(
      { error: "Kuskure wajen rubuta sharhi" },
      { status: 500 }
    );
  }
}