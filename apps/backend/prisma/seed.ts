import 'dotenv/config';
import { PrismaClient, Role } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import * as bcrypt from 'bcrypt';

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const DEFAULT_EMAIL = 'admin@example.com';
const DEFAULT_USERNAME = 'admin';
const DEFAULT_PASSWORD = 'ChangeMe123!';

async function main() {
  const email = process.env.ADMIN_EMAIL ?? DEFAULT_EMAIL;
  const username = process.env.ADMIN_USERNAME ?? DEFAULT_USERNAME;
  const password = process.env.ADMIN_PASSWORD ?? DEFAULT_PASSWORD;

  const nodeEnv = process.env.NODE_ENV ?? 'development';
  if (password === DEFAULT_PASSWORD && nodeEnv === 'production') {
    console.warn(
      '[seed] ADMIN_PASSWORD is still the default. Set ADMIN_PASSWORD before seeding production.',
    );
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      username,
      password: passwordHash,
      roles: { create: { role: Role.SUPER_ADMIN } },
    },
  });

  const hasAdminRole = await prisma.userRole.findFirst({
    where: { userId: user.id, role: Role.SUPER_ADMIN },
  });

  if (!hasAdminRole) {
    await prisma.userRole.create({
      data: { userId: user.id, role: Role.SUPER_ADMIN },
    });
  }

  console.log(`[seed] SUPER_ADMIN ready: ${email}`);

  // Seed 3 initial WhatsApp workers (dev password: ChangeMe123!)
  const defaultWorkerPasswordHash = await bcrypt.hash(DEFAULT_PASSWORD, 10);
  const workers = [
    {
      email: 'worker1@rbea.lk',
      username: 'Worker 1',
      displayName: 'WhatsApp Desk 1',
      whatsappNumber: '+94771000001',
      referralCode: 'w1',
    },
    {
      email: 'worker2@rbea.lk',
      username: 'Worker 2',
      displayName: 'WhatsApp Desk 2',
      whatsappNumber: '+94771000002',
      referralCode: 'w2',
    },
    {
      email: 'worker3@rbea.lk',
      username: 'Worker 3',
      displayName: 'WhatsApp Desk 3',
      whatsappNumber: '+94771000003',
      referralCode: 'w3',
    },
  ];

  for (const w of workers) {
    const workerUser = await prisma.user.upsert({
      where: { email: w.email },
      update: {},
      create: {
        email: w.email,
        username: w.username,
        password: defaultWorkerPasswordHash,
        roles: { create: { role: Role.WORKER } },
      },
    });
    await prisma.workerProfile.upsert({
      where: { userId: workerUser.id },
      update: {},
      create: {
        userId: workerUser.id,
        displayName: w.displayName,
        whatsappNumber: w.whatsappNumber,
        referralCode: w.referralCode,
      },
    });
  }
  console.log('[seed] 3 workers ready (worker1..3@rbea.lk)');

  // Active Ceremony: Royal Business Excellence Award 2026
  const ceremony = await prisma.ceremony.upsert({
    where: { slug: 'royal-business-excellence-award-2026' },
    update: {},
    create: {
      name: 'Royal Business Excellence Award 2026',
      slug: 'royal-business-excellence-award-2026',
      tagline: 'Honoring Visionary Entrepreneurs & Business Leaders',
      description:
        'Recognizing outstanding hard work, leadership, and innovation across Sri Lankan businesses and entrepreneurs.',
      eventDate: new Date('2026-11-28T17:30:00+05:30'),
      venue: 'Shangri-La Hotel, Colombo',
      isActive: true,
      registrationOpen: true,
    },
  });

  // 3 Award Packages (LKR minor units: cents)
  const packages = [
    {
      slug: 'silver-excellence',
      name: 'Silver Excellence Package',
      description:
        'Essential award recognition package for emerging entrepreneurs and professionals.',
      priceCents: 2500000, // LKR 25,000.00
      features: [
        'Official Royal Business Excellence Trophy & Framed Certificate',
        '1 Awardee Gala Dinner Seat',
        'Professional Stage Award Photography',
        'Digital Certificate & Social Media Spotlight Post',
      ],
      maxGuests: 1,
      sortOrder: 1,
    },
    {
      slug: 'gold-excellence',
      name: 'Gold Excellence Package',
      description:
        'Most popular package with VIP seating, media highlights, and guest access.',
      priceCents: 4500000, // LKR 45,000.00
      features: [
        'Crystal Royal Business Excellence Trophy & Gold-Framed Certificate',
        '2 Gala Dinner Seats (Awardee + 1 Guest)',
        'Red Carpet Interview & HD Video Clip',
        'Featured Profile in Official Event Souvenir Magazine',
        'Priority Stage Photography & Press Release Mention',
      ],
      maxGuests: 2,
      sortOrder: 2,
    },
    {
      slug: 'platinum-royal',
      name: 'Platinum Royal Package',
      description:
        'Premier VIP experience with front-row table seating and full brand spotlight.',
      priceCents: 7500000, // LKR 75,000.00
      features: [
        'Signature Platinum Royal Trophy & Special Commendation Plaque',
        '4 Front-Row VIP Gala Dinner Seats',
        'Dedicated Red Carpet Video Interview & Brand Feature',
        'Full-Page Feature in Official Event Souvenir Magazine',
        'Logo Placement on Stage Backdrop & Event Media Wall',
      ],
      maxGuests: 4,
      sortOrder: 3,
    },
  ];

  for (const pkg of packages) {
    await prisma.awardPackage.upsert({
      where: {
        ceremonyId_slug: {
          ceremonyId: ceremony.id,
          slug: pkg.slug,
        },
      },
      update: {},
      create: {
        ceremonyId: ceremony.id,
        name: pkg.name,
        slug: pkg.slug,
        description: pkg.description,
        priceCents: pkg.priceCents,
        currency: 'LKR',
        features: pkg.features,
        maxGuests: pkg.maxGuests,
        sortOrder: pkg.sortOrder,
        isActive: true,
      },
    });
  }
  console.log('[seed] Active ceremony & 3 award packages ready');

  // Seed default bilingual (English + සිංහල) custom registration questions
  const defaultFields = [
    {
      key: 'name_on_trophy',
      label: 'Exact Name to Print on Trophy & Certificate',
      labelSi: 'සම්මානයේ සහ සහතිකයේ මුද්‍රණය කළ යුතු නිවැරදි නම',
      helpText: 'Enter the exact spelling you want engraved on your award.',
      helpTextSi: 'සම්මානයේ සඳහන් විය යුතු නිවැරදි අක්ෂර වින්‍යාසය ඇතුළත් කරන්න.',
      type: 'SHORT_TEXT' as const,
      required: true,
      sortOrder: 1,
    },
    {
      key: 'years_in_business',
      label: 'Years in Business',
      labelSi: 'ව්‍යාපාරයේ පළපුරුද්ද (වසර ගණන)',
      type: 'SELECT' as const,
      options: [
        { label: 'Less than 1 year', labelSi: 'වසර 1 ට අඩු' },
        { label: '1 - 3 years', labelSi: 'වසර 1 - 3' },
        { label: '3 - 5 years', labelSi: 'වසර 3 - 5' },
        { label: 'More than 5 years', labelSi: 'වසර 5 ට වැඩි' },
      ],
      required: false,
      sortOrder: 2,
    },
    {
      key: 'awardee_photo',
      label: 'Awardee Photo or Business Logo (For Magazine & Stage Screen)',
      labelSi: 'සම්මානලාභියාගේ ඡායාරූපය හෝ ව්‍යාපාර ලාංඡනය',
      helpText: 'Upload a clear portrait photo or company logo (JPG, PNG, WebP, or PDF).',
      helpTextSi: 'පැහැදිලි ඡායාරූපයක් හෝ ව්‍යාපාර ලාංඡනයක් උඩුගත කරන්න.',
      type: 'FILE' as const,
      required: false,
      sortOrder: 3,
    },
  ];

  for (const field of defaultFields) {
    await prisma.ceremonyFormField.upsert({
      where: {
        ceremonyId_key: {
          ceremonyId: ceremony.id,
          key: field.key,
        },
      },
      update: {},
      create: {
        ceremonyId: ceremony.id,
        key: field.key,
        label: field.label,
        labelSi: field.labelSi,
        helpText: field.helpText ?? null,
        helpTextSi: field.helpTextSi ?? null,
        type: field.type,
        options: field.options ?? undefined,
        required: field.required,
        isActive: true,
        sortOrder: field.sortOrder,
      },
    });
  }
  console.log('[seed] 3 bilingual registration form questions ready');

  // Seed default bank account if none exists
  const existingBanks = await prisma.bankAccount.count();
  if (existingBanks === 0) {
    await prisma.bankAccount.create({
      data: {
        bankName: 'Commercial Bank of Ceylon PLC',
        branchName: 'Colombo City Branch',
        accountName: 'Royal Business Excellence Award',
        accountNumber: '1000-0000-0000',
        instructions:
          'Please include your Registration Reference Code (e.g. RBEA-2026-0001) in the bank transfer remarks and upload the transfer slip.',
        isActive: true,
        sortOrder: 1,
      },
    });
    console.log('[seed] Sample bank account ready (edit in Admin Settings)');
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => {
    void prisma.$disconnect();
    void pool.end();
  });
