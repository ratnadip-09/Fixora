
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

async function seedCategories() {
  for (const [name, slug, description] of categories) {
    await prisma.serviceCategory.upsert({
      where: { slug },
      update: { name, description },
      create: { name, slug, description },
    });
  }

  console.log(`Successfully seeded ${categories.length} categories.`);
}

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    console.warn('Admin credentials not configured. Skipping Admin creation.');
    return;
  }

  if (password.length < 12) {
    throw new Error('ADMIN_PASSWORD must contain at least 12 characters.');
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const existingUser = await prisma.user.findUnique({
    where: { email },
  });

  if (existingUser && existingUser.role !== Role.ADMIN) {
    throw new Error(
      `The email ${email} already belongs to a non-admin account. Use a separate admin email.`,
    );
  }

  await prisma.user.upsert({
    where: { email },
    update: {
      name: 'Fixora Admin',
      passwordHash,
    },
    create: {
      email,
      name: 'Fixora Admin',
      role: Role.ADMIN,
      passwordHash,
    },
  });

  console.log(`Admin account ready: ${email}`);
}

async function seedDemo() {
  const plumbing = await prisma.serviceCategory.findUniqueOrThrow({
    where: { slug: 'plumbing' },
  });

  const cleaning = await prisma.serviceCategory.findUniqueOrThrow({
    where: { slug: 'home-cleaning' },
  });

  const user = await prisma.user.upsert({
    where: { email: 'demo.provider@fixora.local' },
    update: {},
    create: {
      email: 'demo.provider@fixora.local',
      name: 'Demo Provider',
      role: Role.PROVIDER,
      passwordHash: await bcrypt.hash('DemoPass123', 12),
      providerProfile: {
        create: {
          businessName: 'Demo Home Care',
          bio: 'Local demo provider for development.',
          experienceYears: 6,
          city: 'Imphal',
          latitude: 24.817,
          longitude: 93.9368,
          serviceRadiusKm: 15,
          verificationStatus: 'VERIFIED',
          verifiedAt: new Date(),
        },
      },
    },
    include: {
      providerProfile: true,
    },
  });

  if (!user.providerProfile) {
    throw new Error('Demo provider profile is missing.');
  }

  const providerId = user.providerProfile.id;

  if (
    (await prisma.service.count({ where: { providerId } })) === 0
  ) {
    await prisma.service.createMany({
      data: [
        {
          providerId,
          categoryId: plumbing.id,
          title: 'Tap and pipe leak repair',
          description: 'Diagnosis and repair of leaking taps, joints and pipes.',
          basePrice: 499,
          durationMinutes: 60,
        },
        {
          providerId,
          categoryId: cleaning.id,
          title: 'Deep home cleaning',
          description: 'Full-home deep clean including kitchen and bathrooms.',
          basePrice: 1499,
          durationMinutes: 240,
        },
      ],
    });
  }

  if (
    (await prisma.providerAvailability.count({ where: { providerId } })) === 0
  ) {
    await prisma.providerAvailability.createMany({
      data: [1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
        providerId,
        dayOfWeek,
        startTime: '09:00',
        endTime: '17:00',
      })),
    });
  }

  console.log('Demo Provider account ready.');
}

async function main() {
  console.log('Starting Fixora database seeding...');

  await seedCategories();
  await seedAdmin();

  if (
    process.env.SEED_DEMO === 'true' &&
    process.env.NODE_ENV !== 'production'
  ) {
    await seedDemo();
  }

  console.log('Fixora database seeding completed successfully.');
}

main()
  .catch((error) => {
    console.error('Fixora seeding failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
