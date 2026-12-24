// Fills a local database with invented demo data. Safe to run more than once.
import bcrypt from 'bcryptjs';
import { prisma } from '../src/prismaClient.js';

const DEMO_PASSWORD = 'demo-password';

const users = [
  {
    email: 'alice@example.com',
    username: 'alice',
    trades: [
      { ticker: 'EUR/USD', date: '2025-01-15', trade_direction: 'long', entry: 1.03, exit: 1.04, volume: 5000, strategy: 'Breakout', tags: 'forex,demo' },
      { ticker: 'ACME', date: '2025-02-03', trade_direction: 'short', entry: 120, exit: 114.5, volume: 20, strategy: 'Pullback', tags: 'stocks,demo' },
    ],
  },
  {
    email: 'bob@example.com',
    username: 'bob',
    trades: [
      { ticker: 'BTC/USD', date: '2025-03-10', trade_direction: 'long', entry: 80000, exit: 79000, volume: 1, strategy: 'Trend', tags: 'crypto,demo' },
    ],
  },
];

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('The demo seed must not run in production');
  }

  const password = await bcrypt.hash(DEMO_PASSWORD, 10);
  const now = Math.floor(Date.now() / 1000);

  for (const { trades, ...data } of users) {
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) continue;
    await prisma.user.create({
      data: {
        ...data,
        password,
        trades: { create: trades.map((t) => ({ ...t, createdOn: now })) },
      },
    });
  }

  const [alice, bob] = await Promise.all(users.map((u) => prisma.user.findUnique({ where: { email: u.email } })));
  const trade = await prisma.trade.findFirst({ where: { ownerId: alice.id } });
  if (trade && !(await prisma.comment.findFirst({ where: { ownerId: bob.id } }))) {
    await prisma.comment.create({
      data: { tradeId: trade.id, ownerId: bob.id, content: 'Nice entry!', createdOn: now },
    });
  }

  console.log(`Seeded demo users: ${users.map((u) => u.email).join(', ')}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
