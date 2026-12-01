const mongoose = require('mongoose');

let memoryServer = null;
let connecting = null; // cached across serverless invocations

async function open() {
  let uri = process.env.MONGO_URI || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/districtconnect';
  const useMemory = uri === 'memory';

  if (useMemory) {
    let MongoMemoryServer;
    try {
      ({ MongoMemoryServer } = require('mongodb-memory-server'));
    } catch (e) {
      throw new Error('MONGO_URI=memory needs one extra package. From the project folder run: npm run setup:demo');
    }
    console.log('Starting in-memory MongoDB (the first run downloads about 100 MB, please wait)...');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri('districtconnect');
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  console.log(`MongoDB connected: ${useMemory ? 'in-memory database' : mongoose.connection.host}`);

  if (useMemory) {
    const { seedDatabase } = require('../seed');
    await seedDatabase();
  }
}

/** Connects once and reuses the connection on later calls. Throws on failure. */
function connectDB() {
  if (mongoose.connection.readyState === 1) return Promise.resolve();
  if (!connecting) {
    connecting = open().catch((err) => {
      connecting = null; // allow a retry on the next request
      throw err;
    });
  }
  return connecting;
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
}

module.exports = { connectDB, disconnectDB };
