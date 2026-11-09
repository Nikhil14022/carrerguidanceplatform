import prisma from '../src/lib/prisma';
import { compare } from 'bcryptjs';

async function main() {
  console.log('================ AUDITING USER ACCOUNTS ================');
  const allUsers = await prisma.user.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      clientProfile: {
        include: {
          modules: {
            select: { id: true, status: true, order: true }
          },
          stages: {
            select: { stageNumber: true, status: true }
          }
        }
      },
      mentorProfile: true
    }
  });

  console.log(`Total Users in DB: ${allUsers.length}`);

  const clients = allUsers.filter(u => u.role === 'CLIENT');
  const parents = allUsers.filter(u => u.role === 'PARENT');
  const mentors = allUsers.filter(u => ['MENTOR_PERMANENT', 'MENTOR_TEMPORARY', 'EXPERT'].includes(u.role));
  const admins = allUsers.filter(u => ['ADMIN', 'SUPER_ADMIN'].includes(u.role));

  console.log(`- Clients: ${clients.length}`);
  console.log(`- Parents: ${parents.length}`);
  console.log(`- Mentors: ${mentors.length}`);
  console.log(`- Admins: ${admins.length}`);

  console.log('\n--- CLIENTS AUDIT DETAIL ---');
  for (const c of clients) {
    const isBcrypt = c.password && (c.password.startsWith('$2a$') || c.password.startsWith('$2b$') || c.password.startsWith('$2y$'));
    const moduleCount = c.clientProfile?.modules?.length || 0;
    const submittedCount = c.clientProfile?.modules?.filter(m => ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED'].includes(m.status)).length || 0;
    
    console.log(`Client: ${c.name || 'Unnamed'}`);
    console.log(`  Email: "${c.email}"`);
    console.log(`  Password format valid: ${isBcrypt} (length: ${c.password?.length})`);
    console.log(`  Profile ID: ${c.clientProfile?.id || 'MISSING'}`);
    console.log(`  Modules: ${moduleCount} total, ${submittedCount} completed/submitted`);
    console.log(`  Created: ${c.createdAt.toISOString()}`);
    console.log(`  Updated: ${c.updatedAt.toISOString()}`);
  }

  // Check total response count
  const responseCount = await prisma.moduleResponse.count();
  console.log(`\nTotal Module Responses in DB: ${responseCount}`);
  console.log('================ AUDIT COMPLETE ================');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
