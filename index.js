import { verifyToken } from "./middlewares/verifyToken.js";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./auth.js";
import express from "express";
import cors from "cors";
import { ObjectId } from "mongodb";
import client, { connectToDatabase, db } from "./db.js";

const app = express();
const PORT = process.env.PORT || 5000;

// Vercel reverse proxy er piche HTTPS header trust kora
app.set("trust proxy", 1);

const eventsCollection = db.collection("events");
const newsletterCollection = db.collection("newsletter_subscribers");

// ======== HELPER FUNCTIONS ========

// Bangladesh timezone theke ajker date ber kora
function getTodayDate() {
  // YYYY-MM-DD parts niye local timezone mismatch atkano
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());

  const dateParts = {};

  parts.forEach(({ type, value }) => {
    dateParts[type] = value;
  });

  return `${dateParts.year}-${dateParts.month}-${dateParts.day}`;
}

// Real calendar ar future date verify kora
function isValidFutureDate(date) {
  if (typeof date !== "string") return false;

  const match = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);

  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const parsedDate = new Date(Date.UTC(year, month - 1, day));

  // Feb 30 er moto fake date rollover dhora
  const isRealDate =
    parsedDate.getUTCFullYear() === year &&
    parsedDate.getUTCMonth() === month - 1 &&
    parsedDate.getUTCDate() === day;

  if (!isRealDate) return false;

  return date > getTodayDate();
}

// Validate thumbnail URL
function isValidImageURL(url) {
  if (typeof url !== "string") return false;

  try {
    const parsedURL = new URL(url);

    return parsedURL.protocol === "http:" || parsedURL.protocol === "https:";
  } catch {
    return false;
  }
}

// Shudhu allowed fields niye client spoofing atkano
function validateEventData(data, required = false) {
  const allowedFields = [
    "title",
    "description",
    "category",
    "thumbnail",
    "location",
    "date",
  ];

  const validatedData = {};
  const errors = {};

  for (const field of allowedFields) {
    const value = data[field];

    if (required && (value === undefined || value === null || value === "")) {
      errors[field] = `${field} is required`;
      continue;
    }

    if (value === undefined) continue;

    if (typeof value !== "string" || !value.trim()) {
      errors[field] = `${field} must be a non-empty string`;
      continue;
    }

    const trimmedValue = value.trim();

    if (field === "date") {
      if (!isValidFutureDate(trimmedValue)) {
        errors.date = "Event date must be a valid future date";
        continue;
      }
    }

    if (field === "thumbnail") {
      if (!isValidImageURL(trimmedValue)) {
        errors.thumbnail = "Please provide a valid HTTP or HTTPS image URL";
        continue;
      }
    }

    validatedData[field] = trimmedValue;
  }

  if (required) {
    for (const field of allowedFields) {
      if (!validatedData[field] && !errors[field]) {
        errors[field] = `${field} is required`;
      }
    }
  }

  return {
    validatedData,
    errors,
  };
}

// ======== MIDDLEWARE ========

app.use(
  cors({
    origin: [
      "http://localhost:3000",
      ...(process.env.CLIENT_URL ? [process.env.CLIENT_URL] : []),
    ],
    credentials: true,
  }),
);

// Route execute howar age MongoDB connection ensure kora
app.use(async (req, res, next) => {
  try {
    await connectToDatabase();
    next();
  } catch (error) {
    console.error("Database connection error:", error);
    res.status(500).send({
      message: "Database connection failed",
    });
  }
});

// Better Auth Handler
app.all("/api/auth/*splat", toNodeHandler(auth));

// JSON Middleware
app.use(express.json());

// ======== TEST API ========

app.get("/", (req, res) => {
  res.send("Social Development Events Platform Server is Running!");
});

app.get("/protected", verifyToken, (req, res) => {
  res.send({
    message: "You are authenticated!",
    user: req.user,
  });
});

// ======== GET ALL UPCOMING EVENTS ========

app.get("/events", async (req, res) => {
  try {
    // Shudhu ajker ar future event filter kora
    const query = {
      date: { $gte: getTodayDate() },
    };

    if (req.query.category && req.query.category !== "All") {
      query.category = req.query.category;
    }

    const cursor = eventsCollection
      .find(query)
      .project({ joinedUsers: 0 })
      .sort({ date: 1 });

    // Homepage er jonno MongoDB limit apply kora
    const parsedLimit = Number.parseInt(req.query.limit, 10);
    if (Number.isInteger(parsedLimit) && parsedLimit > 0) {
      cursor.limit(Math.min(parsedLimit, 100));
    }

    const events = await cursor.toArray();

    res.send(events);
  } catch (error) {
    console.error("Failed to fetch events:", error);

    res.status(500).send({
      message: "Failed to fetch events",
    });
  }
});

// ======== GET MY CREATED EVENTS ========

app.get("/my-events", verifyToken, async (req, res) => {
  try {
    // Creator er sob past ar future event
    const events = await eventsCollection
      .find({ creatorEmail: req.user.email })
      .project({ joinedUsers: 0 })
      .sort({ date: 1 })
      .toArray();

    res.send(events);
  } catch (error) {
    console.error("Failed to fetch user events:", error);

    res.status(500).send({
      message: "Failed to fetch your events",
    });
  }
});

// ======== GET SINGLE EVENT ========

app.get("/events/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).send({
        message: "Invalid Event ID",
      });
    }

    const event = await eventsCollection.findOne(
      { _id: new ObjectId(id) },
      { projection: { joinedUsers: 0 } },
    );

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

// ======== JOIN EVENT ========

app.post("/events/:id/join", verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userEmail = req.user.email;

    if (!ObjectId.isValid(id)) {
      return res.status(400).send({
        message: "Invalid Event ID",
      });
    }

    const event = await eventsCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!event) {
      return res.status(404).send({
        message: "Event Not Found",
      });
    }

    // Creator nijeri event e join korte parbena
    if (event.creatorEmail === userEmail) {
      return res.status(403).send({
        message: "You cannot join your own event.",
      });
    }

    // $addToSet diye ekbar-e duplicate join atkano
    const result = await eventsCollection.updateOne(
      {
        _id: new ObjectId(id),
        creatorEmail: { $ne: userEmail },
      },
      {
        $addToSet: {
          joinedUsers: userEmail,
        },
      },
    );

    if (result.matchedCount === 0) {
      return res.status(403).send({
        message: "You cannot join your own event.",
      });
    }

    if (result.modifiedCount === 0) {
      return res.status(409).send({
        message: "You have already joined this event.",
      });
    }

    res.send({
      message: "Event Joined Successfully!",
    });
  } catch (error) {
    console.error("Failed to join event:", error);

    res.status(500).send({
      message: "Failed to join event",
    });
  }
});

// ======== GET JOINED EVENTS ========

app.get("/joined-events", verifyToken, async (req, res) => {
  try {
    const userEmail = req.user.email;

    const events = await eventsCollection
      .find({
        joinedUsers: userEmail,
        creatorEmail: { $ne: userEmail },
      })
      .project({ joinedUsers: 0 })
      .sort({ date: 1 })
      .toArray();

    res.send(events);
  } catch (error) {
    console.error("Failed to fetch joined events:", error);

    res.status(500).send({
      message: "Failed to fetch joined events",
    });
  }
});

// ======== LEAVE EVENT ========

app.delete("/events/:id/join", verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    const userEmail = req.user.email;

    if (!ObjectId.isValid(id)) {
      return res.status(400).send({
        message: "Invalid Event ID",
      });
    }

    const event = await eventsCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!event) {
      return res.status(404).send({
        message: "Event Not Found",
      });
    }

    // Creator nijeri event e join korte parbena
    if (event.creatorEmail === userEmail) {
      return res.status(403).send({
        message: "You cannot leave your own event.",
      });
    }

    // $pull diye joinedUsers array theke email sorano
    const result = await eventsCollection.updateOne(
      {
        _id: new ObjectId(id),
        creatorEmail: { $ne: userEmail },
      },
      {
        $pull: {
          joinedUsers: userEmail,
        },
      },
    );

    if (result.matchedCount === 0) {
      return res.status(403).send({
        message: "You cannot leave your own event.",
      });
    }

    if (result.modifiedCount === 0) {
      return res.status(404).send({
        message: "You have not joined this event.",
      });
    }

    res.send({
      message: "You Left the Event Successfully!",
    });
  } catch (error) {
    console.error("Failed to leave event:", error);

    res.status(500).send({
      message: "Failed to leave event",
    });
  }
});

// ======== CREATE EVENT ========

app.post("/events", verifyToken, async (req, res) => {
  try {
    const { validatedData, errors } = validateEventData(req.body, true);

    if (Object.keys(errors).length > 0) {
      return res.status(400).send({
        message: "Invalid Event Data",
        errors,
      });
    }

    // Token theke verified creator email neya hoy
    const newEvent = {
      ...validatedData,
      creatorEmail: req.user.email,
      joinedUsers: [],
      createdAt: new Date().toISOString(),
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

// ======== UPDATE EVENT ========

app.put("/events/:id", verifyToken, async (req, res) => {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).send({
        message: "Invalid Event ID",
      });
    }

    const { validatedData, errors } = validateEventData(req.body);

    if (Object.keys(errors).length > 0) {
      return res.status(400).send({
        message: "Invalid Event Data",
        errors,
      });
    }

    if (Object.keys(validatedData).length === 0) {
      return res.status(400).send({
        message: "No valid fields provided for update",
      });
    }

    const existingEvent = await eventsCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!existingEvent) {
      return res.status(404).send({
        message: "Event Not Found",
      });
    }

    // Ownership verify kore update allow kora
    if (existingEvent.creatorEmail !== req.user.email) {
      return res.status(403).send({
        message: "You are not authorized to update this event",
      });
    }

    await eventsCollection.updateOne(
      {
        _id: new ObjectId(id),
        creatorEmail: req.user.email,
      },
      {
        $set: validatedData,
      },
    );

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

// ======== DELETE EVENT ========

app.delete("/events/:id", verifyToken, async (req, res) => {
  try {
    const { id } = req.params;

    if (!ObjectId.isValid(id)) {
      return res.status(400).send({
        message: "Invalid Event ID",
      });
    }

    const existingEvent = await eventsCollection.findOne({
      _id: new ObjectId(id),
    });

    if (!existingEvent) {
      return res.status(404).send({
        message: "Event Not Found",
      });
    }

    // Creator chara onno keu delete korte parbena
    if (existingEvent.creatorEmail !== req.user.email) {
      return res.status(403).send({
        message: "You are not authorized to delete this event",
      });
    }

    await eventsCollection.deleteOne({
      _id: new ObjectId(id),
      creatorEmail: req.user.email,
    });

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

// ======== NEWSLETTER SUBSCRIPTION ========

app.post("/newsletter/subscribe", async (req, res) => {
  try {
    const rawEmail = req.body?.email;

    if (typeof rawEmail !== "string" || !rawEmail.trim()) {
      return res.status(400).send({
        message: "Email address is required.",
      });
    }

    const email = rawEmail.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email)) {
      return res.status(400).send({
        message: "Please enter a valid email address.",
      });
    }

    // Duplicate email subscription check kora
    const existing = await newsletterCollection.findOne({ email });
    if (existing) {
      return res.status(409).send({
        message: "You are already subscribed to Pashe Daran updates.",
      });
    }

    await newsletterCollection.insertOne({
      email,
      subscribedAt: new Date().toISOString(),
    });

    res.status(201).send({
      message: "Subscribed successfully! Thank you for staying connected.",
    });
  } catch (error) {
    console.error("Newsletter subscription failed:", error);
    res.status(500).send({
      message: "Failed to subscribe. Please try again later.",
    });
  }
});

// ======== START SERVER ========

async function startServer() {
  try {
    await connectToDatabase();

    console.log("MongoDB Connected Successfully!");

    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  } catch (error) {
    console.error("MongoDB Connection Failed:", error);
  }
}

// Local dev e listen korbe, Vercel e serverless export hobe
if (!process.env.VERCEL) {
  startServer();
}

export default app;
