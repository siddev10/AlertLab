import mongoose from 'mongoose';

let pending;

async function open(uri) {
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    console.log('MongoDB connected');
  } catch {
    throw new Error('MongoDB connection failed');
  }
}

export async function connectDatabase(uri) {
  if (mongoose.connection.readyState === 1) return;
  pending ??= open(uri).finally(() => {
    pending = undefined;
  });
  await pending;
}

export async function disconnectDatabase() {
  // A failed attempt may still have allocated driver resources.
  await pending?.catch(() => {});
  try {
    await mongoose.disconnect();
  } catch {
    throw new Error('MongoDB disconnect failed');
  }
}
