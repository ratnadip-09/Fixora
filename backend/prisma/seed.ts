import { PrismaClient, Role } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const categories = [
  ['Plumbing', 'plumbing', 'Leaks, blocked drains, fittings and bathroom or kitchen plumbing.'],
  ['Electrical Services', 'electrical-services', 'Wiring, switches, fans, lighting and fault finding.'],
  ['Home Cleaning', 'home-cleaning', 'Regular and deep cleaning for homes and apartments.'],
  ['AC Repair and Maintenance', 'ac-repair-and-maintenance', 'Servicing, gas refilling, installation and repair of air conditioners.'],
  ['Appliance Repair', 'appliance-repair', 'Washing machines, refrigerators, microwaves and other home appliances.'],
  ['Painting', 'painting', 'Interior and exterior painting, waterproofing and touch-ups.'],
  ['Carpentry', 'carpentry', 'Furniture repair, fittings, doors, wardrobes and custom woodwork.'],
  ['Pest Control', 'pest-control', 'Treatment for termites, cockroaches, rodents and other household pests.'],
  ['Vehicle Repair', 'vehicle-repair', 'Two- and four-wheeler servicing, diagnostics and on-site repairs.'],
  ['Computer and Laptop Repair', 'computer-and-laptop-repair', 'Hardware fixes, OS and software issues, upgrades and data recovery.'],
] as const;

async function main() {
  for (const [name, slug, description] of categories) {
    await prisma.serviceCategory.upsert({
      where: { slug },
      update: {},
      create: { name, slug, description },
    });
  }

  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.warn('ADMIN_EMAIL / ADMIN_PASSWORD not set – skipping admin creation.');
  } else {
    await prisma.user.upsert({
      where: { email: email.toLowerCase() },
      update: {},
      create: {
        email: email.toLowerCase(),
        name: 'Fixora Admin',
        role: Role.ADMIN,
        passwordHash: await bcrypt.hash(password, 12),
      },
    });
    console.log(`Admin ready: ${email.toLowerCase()}`);
  }
  console.log(`Seeded ${categories.length} categories.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
