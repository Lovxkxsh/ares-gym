// Mock data for demonstration only. Not real business data.

export const PLANS = [
  {
    id: 'one-month',
    name: '1 Month',
    price: '₹1,499',
    features: ['Just get started'],
  },
  {
    id: 'three-months',
    name: '3 Months',
    price: '₹3,999',
    features: ['₹1,333/month'],
  },
  {
    id: 'six-months',
    name: '6 Months',
    price: '₹6,999',
    features: ['₹1,167/month'],
  },
  {
    id: 'twelve-months',
    name: '12 Months',
    price: '₹11,999',
    features: ['Just ₹1,000/month'],
  },
  {
    id: 'couple-membership',
    name: 'Couple Membership',
    price: '₹19,999',
    features: ['12 MONTHS', 'Two people • One year of fitness'],
  },
];

export const TRAINERS = [
  {
    id: 1,
    name: 'Trainer One',
    specialty: 'Strength training',
    bio: 'Mock bio for demonstration.',
  },
  {
    id: 2,
    name: 'Trainer Two',
    specialty: 'Conditioning',
    bio: 'Mock bio for demonstration.',
  },
  {
    id: 3,
    name: 'Trainer Three',
    specialty: 'Mobility',
    bio: 'Mock bio for demonstration.',
  },
];

export const ADMIN_MOCK = {
  plans: [
    { id: 'Bronze', name: 'Bronze', price: '$49 / month', status: 'Active' },
    { id: 'Gold', name: 'Gold', price: '$89 / month', status: 'Active' },
  ],
  trainers: [
    { id: 1, name: 'Trainer One', status: 'Active' },
    { id: 2, name: 'Trainer Two', status: 'Active' },
  ],
  enquiries: [
    { id: 1, name: 'John Doe', message: 'Mock enquiry message.', status: 'New' },
  ],
};
