
import "dotenv/config";
import { MongoClient } from "mongodb";

// Ekhane MongoDB er URI process hoye ashche
const client = new MongoClient(process.env.MONGODB_URI);

export const db = client.db("social-development-events");

export default client;
