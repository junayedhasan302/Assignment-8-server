import "dotenv/config";
import { MongoClient } from "mongodb";

// Ekhane MongoDB er URI process hoye ashche
const client = new MongoClient(process.env.MONGODB_URI);

export const db = client.db("social-development-events");

// Serverless warm request e connection ar index reuse kora
export async function connectToDatabase() {
  if (!globalThis._pasheDaranMongoPromise) {
    globalThis._pasheDaranMongoPromise = (async () => {
      await client.connect();

      const eventsCollection = db.collection("events");
      const newsletterCollection = db.collection("newsletter_subscribers");

      // Query fast korar jonno ekbar-e MongoDB index banano
      await eventsCollection.createIndex({ date: 1 });
      await eventsCollection.createIndex({ creatorEmail: 1, date: 1 });
      await eventsCollection.createIndex({ joinedUsers: 1, date: 1 });
      await newsletterCollection.createIndex({ email: 1 }, { unique: true });

      return client;
    })().catch((error) => {
      globalThis._pasheDaranMongoPromise = null;
      throw error;
    });
  }

  return globalThis._pasheDaranMongoPromise;
}

export default client;
