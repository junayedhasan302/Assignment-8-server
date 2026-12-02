import { verifyToken } from "./middlewares/verifyToken.js";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./auth.js";
import express from "express";
import cors from "cors";
import { ObjectId } from "mongodb";
import client, { db } from "./db.js";

const app = express();
const PORT = process.env.PORT || 5000;

const eventsCollection = db.collection("events");

// CORS Middleware
app.use(
  cors({
    origin: "http://localhost:3000",
    credentials: true,
  }),
);

// Better Auth Handler
app.all("/api/auth/*splat", toNodeHandler(auth));

// JSON Middleware
app.use(express.json());

// Test API
app.get("/", (req, res) => {
  res.send("Social Development Events Platform Server is Running!");
});

// Protected Test API
app.get("/protected", verifyToken, (req, res) => {
  res.send({
    message: "You are authenticated!",
    user: req.user,
  });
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

    if (!ObjectId.isValid(id)) {
      return res.status(400).send({ message: "Invalid Event ID" });
    }

    const event = await eventsCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!event) {
      return res.status(404).send({ message: "Event Not Found" });
    }

    res.send(event);
  } catch (error) {
    console.error("Failed to fetch event:", error);
    res.status(500).send({ message: "Failed to fetch event" });
  }
});

// POST New Event (Protected)
app.post("/events", verifyToken, async (req, res) => {
  try {
    const { title, description, category, thumbnail, location, date } =
      req.body;

    if (
      !title ||
      !description ||
      !category ||
      !thumbnail ||
      !location ||
      !date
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
      creatorEmail: req.user.email,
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

// UPDATE Event (Protected - Owner Only)
app.put("/events/:id", verifyToken, async (req, res) => {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).send({ message: "Invalid Event ID" });
    }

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
      {
        _id: new ObjectId(id),
        creatorEmail: req.user.email,
      },
      { $set: updatedEvent },
    );

    if (result.matchedCount === 0) {
      return res.status(404).send({
        message: "Event Not Found or You Are Not the Owner",
      });
    }

    res.send({ message: "Event Updated Successfully!" });
  } catch (error) {
    console.error("Failed to update event:", error);
    res.status(500).send({ message: "Failed to update event" });
  }
});

// DELETE Event (Protected - Owner Only)
app.delete("/events/:id", verifyToken, async (req, res) => {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).send({ message: "Invalid Event ID" });
    }

    const result = await eventsCollection.deleteOne({
      _id: new ObjectId(id),
      creatorEmail: req.user.email,
    });

    if (result.deletedCount === 0) {
      return res.status(404).send({
        message: "Event Not Found or You Are Not the Owner",
      });
    }

    res.send({ message: "Event Deleted Successfully!" });
  } catch (error) {
    console.error("Failed to delete event:", error);
    res.status(500).send({ message: "Failed to delete event" });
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
