import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  const tenantId = 'tenant-001';

  const tenantConfig = await prisma.tenantConfig.upsert({
    where: { tenant_id: tenantId },
    update: {},
    create: {
      tenant_id: tenantId,
      priority_alpha: 0.5,
      priority_beta: 0.5,
      grace_period_minutes: 10,
      max_message_count: 50,
      max_delay_minutes: 1440,
    },
  });

  console.log('Created tenant config:', tenantConfig.tenant_id);

  const inbox1 = await prisma.inbox.upsert({
    where: {
      tenant_id_phone_number: {
        tenant_id: tenantId,
        phone_number: '+1234567890',
      },
    },
    update: {},
    create: {
      tenant_id: tenantId,
      phone_number: '+1234567890',
      display_name: 'Sales Inbox',
    },
  });

  const inbox2 = await prisma.inbox.upsert({
    where: {
      tenant_id_phone_number: {
        tenant_id: tenantId,
        phone_number: '+0987654321',
      },
    },
    update: {},
    create: {
      tenant_id: tenantId,
      phone_number: '+0987654321',
      display_name: 'Support Inbox',
    },
  });

  console.log('Created inboxes:', inbox1.display_name, inbox2.display_name);

  const adminOperator = await prisma.operator.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      tenant_id: tenantId,
      role: 'ADMIN',
    },
  });

  const managerOperator = await prisma.operator.upsert({
    where: { id: 2 },
    update: {},
    create: {
      id: 2,
      tenant_id: tenantId,
      role: 'MANAGER',
    },
  });

  const operator1 = await prisma.operator.upsert({
    where: { id: 3 },
    update: {},
    create: {
      id: 3,
      tenant_id: tenantId,
      role: 'OPERATOR',
    },
  });

  const operator2 = await prisma.operator.upsert({
    where: { id: 4 },
    update: {},
    create: {
      id: 4,
      tenant_id: tenantId,
      role: 'OPERATOR',
    },
  });

  console.log('Created operators:', adminOperator.id, managerOperator.id, operator1.id, operator2.id);

  await prisma.operatorInboxSubscription.createMany({
    data: [
      { operator_id: operator1.id, inbox_id: inbox1.id },
      { operator_id: operator1.id, inbox_id: inbox2.id },
      { operator_id: operator2.id, inbox_id: inbox2.id },
      { operator_id: managerOperator.id, inbox_id: inbox1.id },
      { operator_id: managerOperator.id, inbox_id: inbox2.id },
    ],
    skipDuplicates: true,
  });

  console.log('Created operator subscriptions');

  await prisma.operatorStatus.createMany({
    data: [
      { operator_id: operator1.id, status: 'AVAILABLE' },
      { operator_id: operator2.id, status: 'AVAILABLE' },
      { operator_id: managerOperator.id, status: 'AVAILABLE' },
    ],
    skipDuplicates: true,
  });

  console.log('Created operator statuses');

  const label1 = await prisma.label.create({
    data: {
      tenant_id: tenantId,
      inbox_id: inbox1.id,
      name: 'Urgent',
      color: '#FF0000',
      created_by: adminOperator.id,
    },
  });

  const label2 = await prisma.label.create({
    data: {
      tenant_id: tenantId,
      inbox_id: inbox2.id,
      name: 'VIP',
      color: '#00FF00',
      created_by: managerOperator.id,
    },
  });

  console.log('Created labels:', label1.name, label2.name);

  const now = new Date();

  for (let i = 1; i <= 10; i++) {
    const conversation = await prisma.conversationRef.create({
      data: {
        tenant_id: tenantId,
        inbox_id: i <= 5 ? inbox1.id : inbox2.id,
        external_conversation_id: `ext-conv-${i}`,
        customer_phone_number: `+1555000${i.toString().padStart(4, '0')}`,
        state: 'QUEUED',
        last_message_at: new Date(now.getTime() - i * 60 * 60 * 1000),
        message_count: Math.floor(Math.random() * 10) + 1,
        priority_score: 0,
      },
    });

    if (i % 3 === 0) {
      await prisma.conversationLabel.create({
        data: {
          conversation_id: conversation.id,
          label_id: i <= 5 ? label1.id : label2.id,
        },
      });
    }
  }

  console.log('Created 10 sample conversations');

  console.log('Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
