import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { MongoClient, ObjectId } from "mongodb";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

const client = new MongoClient(process.env.MONGODB_URI);

// MongoDB Database & Collection
const db = client.db("social-development-events");
const eventsCollection = db.collection("events");

// Middleware
app.use(cors());
app.use(express.json());

// Test API
app.get("/", (req, res) => {
  res.send("Social Development Events Platform Server is Running!");
});

// GET All Events
app.get("/events", async (req, res) => {
  try {
    const events = await eventsCollection.find().sort({ date: 1 }).toArray();

    res.send(events);
  } catch (error) {
    console.error("Failed to fetch events:", error);
    res.status(500).send({ message: "Failed to fetch events" });
  }
});

// GET Single Event
app.get("/events/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const event = await eventsCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!event) {
      return res.status(404).send({
        message: "Event Not Found",
      });
    }

    res.send(event);
  } catch (error) {
    console.error("Failed to fetch event:", error);
    res.status(500).send({
      message: "Failed to fetch event",
    });
  }
});

// DELETE Event
app.delete("/events/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const result = await eventsCollection.deleteOne({
      _id: new ObjectId(id),
    });

    if (result.deletedCount === 0) {
      return res.status(404).send({
        message: "Event Not Found",
      });
    }

    res.send({
      message: "Event Deleted Successfully!",
    });
  } catch (error) {
    console.error("Failed to delete event:", error);
    res.status(500).send({
      message: "Failed to delete event",
    });
  }
});

// UPDATE Event
app.put("/events/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const allowedFields = [
      "title",
      "description",
      "category",
      "thumbnail",
      "location",
      "date",
    ];

    const updatedEvent = {};

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updatedEvent[field] = req.body[field];
      }
    });

    if (Object.keys(updatedEvent).length === 0) {
      return res.status(400).send({
        message: "No valid fields provided for update",
      });
    }

    const result = await eventsCollection.updateOne(
      { _id: new ObjectId(id) },
      { $set: updatedEvent }
    );

    if (result.matchedCount === 0) {
      return res.status(404).send({
        message: "Event Not Found",
      });
    }

    res.send({
      message: "Event Updated Successfully!",
    });
  } catch (error) {
    console.error("Failed to update event:", error);
    res.status(500).send({
      message: "Failed to update event",
    });
  }
});

// POST New Event
app.post("/events", async (req, res) => {
  try {
    const newEvent = req.body;

    const result = await eventsCollection.insertOne(newEvent);

    res.status(201).send({
      message: "Event Created Successfully!",
      insertedId: result.insertedId,
    });
  } catch (error) {
    console.error("Failed to create event:", error);
    res.status(500).send({ message: "Failed to create event" });
  }
});

// POST New Event
app.post("/events", async (req, res) => {
  try {
    const {
      title,
      description,
      category,
      thumbnail,
      location,
      date,
      creatorEmail,
    } = req.body;

    // Required Field Validation
    if (
      !title ||
      !description ||
      !category ||
      !thumbnail ||
      !location ||
      !date ||
      !creatorEmail
    ) {
      return res.status(400).send({
        message: "All fields are required",
      });
    }

    const newEvent = {
      title,
      description,
      category,
      thumbnail,
      location,
      date,
      creatorEmail,
    };

    const result = await eventsCollection.insertOne(newEvent);

    res.status(201).send({
      message: "Event Created Successfully!",
      insertedId: result.insertedId,
    });
  } catch (error) {
    console.error("Failed to create event:", error);
    res.status(500).send({
      message: "Failed to create event",
    });
  }
});

// Start Server
async function startServer() {
  try {
    await client.connect();
    console.log("MongoDB Connected Successfully!");

    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  } catch (error) {
    console.error("MongoDB Connection Failed:", error);
  }
}

startServer();
