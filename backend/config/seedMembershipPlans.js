import MembershipPlan from '../models/MembershipPlan.js';

// Default plans mirror the membership fees previously shown on the website
// (frontend static data in src/data/mockData.js), confirmed by the owner.
const DEFAULT_MEMBERSHIP_PLANS = [
  {
    name: '1 month',
    durationMonths: 1,
    price: 1499,
    description: 'One month membership.',
    features: ['Just get started'],
    displayOrder: 1,
  },
  {
    name: '3 months',
    durationMonths: 3,
    price: 3999,
    description: 'Three month membership.',
    features: ['â‚¹1,333/month'],
    displayOrder: 2,
  },
  {
    name: '6 months',
    durationMonths: 6,
    price: 6999,
    description: 'Six month membership.',
    features: ['â‚¹1,167/month'],
    displayOrder: 3,
  },
  {
    name: '12 months',
    durationMonths: 12,
    price: 11999,
    description: 'Twelve month membership.',
    features: ['Just â‚¹1,000/month'],
    displayOrder: 4,
  },
  {
    name: 'couple membership',
    durationMonths: 12,
    price: 19999,
    description: 'Twelve months membership for two people.',
    features: ['12 MONTHS', 'Two people â€¢ One year of fitness'],
    displayOrder: 5,
  },
];

export async function ensureSeedMembershipPlans() {
  console.info('Creating membership plan indexes...');
  await MembershipPlan.createIndexes();
  console.info('Membership plan indexes created successfully.');

  let inserted = 0;

  for (const plan of DEFAULT_MEMBERSHIP_PLANS) {
    const result = await MembershipPlan.updateOne(
      { name: plan.name },
      { $setOnInsert: { ...plan, isActive: true } },
      { upsert: true },
    );

    if (result.upsertedCount > 0) inserted += 1;
  }

  if (inserted > 0) {
    console.info(`Seeded ${inserted} default membership plan(s).`);
  }

  console.info('Membership plan seeding completed.');
}