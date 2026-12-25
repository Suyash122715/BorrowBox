// Starts a database for integration tests.
//  - If TEST_MONGODB_URI is set (local mongod or an Atlas cluster), a throwaway database with a random
//    name is created on it and dropped afterwards. Never point this at data you care about.
//  - Otherwise an in-memory MongoDB is downloaded and started (needs internet on first run).
import mongoose from 'mongoose';
import crypto from 'crypto';

let memory;

export async function startTestDb() {
  const base = process.env.TEST_MONGODB_URI;
  if (base) {
    const dbName = `borrowbox_test_${crypto.randomBytes(4).toString('hex')}`;
    await mongoose.connect(base, { dbName });
    return;
  }
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  memory = await MongoMemoryServer.create();
  await mongoose.connect(memory.getUri());
}

export async function stopTestDb() {
  if (process.env.TEST_MONGODB_URI) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
  if (memory) await memory.stop();
}
