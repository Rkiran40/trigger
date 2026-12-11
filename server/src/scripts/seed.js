import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { connectDatabase } from '../config/db.js';
import { User } from '../models/User.js';
import { Assessment } from '../models/Assessment.js';
import { Question } from '../models/Question.js';

dotenv.config();

async function seed() {
  await connectDatabase();

  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@gmail.com').toLowerCase();
  const adminMobile = process.env.SEED_ADMIN_MOBILE || '+919876543210';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@12345';
  const adminName = process.env.SEED_ADMIN_NAME || 'System Administrator';

  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    admin = await User.create({
      fullName: adminName,
      email: adminEmail,
      mobile: adminMobile,
      passwordHash,
      role: 'admin',
      isEmailVerified: true,
    });
    console.log(`[Seed] Created admin user: ${adminEmail}`);
  } else {
    console.log(`[Seed] Admin user already exists: ${adminEmail}`);
  }

  const existingAssessmentCount = await Assessment.countDocuments();
  if (existingAssessmentCount === 0) {
    const releasedExam = await Assessment.create({
      title: 'Core Computer Science & System Design Evaluation',
      description:
        'A timed proctored evaluation covering data structures, operating systems, HTTP fundamentals, and relational/document databases.',
      durationMinutes: 20,
      passingScore: 60,
      negativeMarkingEnabled: true,
      negativeMarkRatio: 0.25,
      status: 'RELEASED',
      releasedAt: new Date(),
      createdBy: admin._id,
    });

    await Question.insertMany([
      {
        assessmentId: releasedExam._id,
        questionText: 'Which data structure guarantees O(1) average time complexity for key-value lookups?',
        options: ['Binary Search Tree', 'Hash Table', 'Linked List', 'Min Heap'],
        correctOptionIndex: 1,
        marks: 2,
        order: 0,
      },
      {
        assessmentId: releasedExam._id,
        questionText: 'Which HTTP status code indicates that a request succeeded and a new resource was created?',
        options: ['200 OK', '201 Created', '204 No Content', '304 Not Modified'],
        correctOptionIndex: 1,
        marks: 2,
        order: 1,
      },
      {
        assessmentId: releasedExam._id,
        questionText: 'In operating systems, which condition is NOT one of the four Coffman conditions for deadlock?',
        options: ['Mutual Exclusion', 'Hold and Wait', 'Preemption Allowed', 'Circular Wait'],
        correctOptionIndex: 2,
        marks: 2,
        order: 2,
      },
      {
        assessmentId: releasedExam._id,
        questionText: 'What is the primary purpose of a database index?',
        options: [
          'Encrypt row payloads at rest',
          'Accelerate query lookup speed at the cost of extra write/storage overhead',
          'Automatically normalize tables to 3NF',
          'Compress JSON blobs across shards',
        ],
        correctOptionIndex: 1,
        marks: 2,
        order: 3,
      },
      {
        assessmentId: releasedExam._id,
        questionText: 'Which algorithm is typically used to find the shortest path in a weighted graph with non-negative edge weights?',
        options: ['Kruskal Algorithm', 'Breadth-First Search', 'Dijkstra Algorithm', 'Topological Sort'],
        correctOptionIndex: 2,
        marks: 2,
        order: 4,
      },
    ]);

    await Assessment.create({
      title: 'Frontend Engineering & TypeScript Screening (Draft)',
      description:
        'Draft assessment awaiting final review before release to registered candidates.',
      durationMinutes: 30,
      passingScore: 50,
      negativeMarkingEnabled: false,
      status: 'DRAFT',
      createdBy: admin._id,
    });

    console.log('[Seed] Created sample RELEASED and DRAFT assessments.');
  }

  console.log('[Seed] Completed.');
  process.exit(0);
}

seed().catch((err) => {
  console.error('[Seed] Error:', err);
  process.exit(1);
});
