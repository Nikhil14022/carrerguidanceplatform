import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import prisma from '@/lib/prisma'

export const dynamic = 'force-dynamic';


export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth()
    const { id } = await params

    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const isTeam = ['SUPER_ADMIN', 'ADMIN', 'EXPERT', 'MENTOR_PERMANENT', 'MENTOR_TEMPORARY'].includes(session.user.role)

    let clientModule = null;
    if (isTeam) {
      clientModule = await prisma.clientModule.findUnique({
        where: { id },
        include: { module: true, response: true }
      });
    } else {
      if (session.user.role !== 'CLIENT') {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }

      const clientProfile = await prisma.clientProfile.findUnique({
        where: { userId: session.user.id }
      })

      if (!clientProfile) {
        return NextResponse.json({ error: 'Profile not found' }, { status: 404 })
      }

      clientModule = await prisma.clientModule.findFirst({
        where: {
          id: id,
          clientProfileId: clientProfile.id
        },
        include: {
          module: true,
          response: true
        }
      })
    }

    if (!clientModule) {
      return NextResponse.json({ error: 'Module not found' }, { status: 404 })
    }

    if (!isTeam && clientModule.status === 'LOCKED') {
      return NextResponse.json({ error: 'Module is locked' }, { status: 403 })
    }

    const isSubmittedOrApproved =
      clientModule.status === 'APPROVED' ||
      clientModule.status === 'SUBMITTED' ||
      clientModule.status === 'UNDER_REVIEW' ||
      Boolean(clientModule.response?.approvedAt) ||
      Boolean(clientModule.response?.submittedAt);

    const effectiveStatus =
      (!isTeam && isSubmittedOrApproved)
        ? (clientModule.status === 'APPROVED' || clientModule.response?.approvedAt ? 'APPROVED' : 'SUBMITTED')
        : clientModule.status;

    return NextResponse.json({
      module: {
        id: clientModule.id,
        moduleId: clientModule.moduleId,
        title: clientModule.module.title,
        description: clientModule.module.description,
        schema: clientModule.module.schema,
        status: effectiveStatus,
        mentorNotes: clientModule.mentorNotes,
      },
      response: clientModule.response
    })
  } catch (error: any) {
    console.error('Module detail error:', error)
    return NextResponse.json({
      error: 'Internal server error',
      details: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    }, { status: 500 })
  }
}
