const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();

const Price = require("./models/Price");
const Driver = require("./models/Driver");
const Ride = require("./models/Ride");

const app = express();

// ================= MIDDLEWARE =================

app.use(cors());
app.use(express.json());

// ================= DATABASE CONNECTION =================

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("✅ MongoDB Connected");
  })
  .catch((err) => {
    console.log("❌ MongoDB Connection Error:", err.message);
  });

// ================= TEST ROUTE =================

app.get("/", (req, res) => {
  res.send("🚗 Decentralized Ride Sharing Backend Running");
});

// =====================================================
// GET PRICE
// =====================================================

app.get("/getPrice", async (req, res) => {
  try {
    const { source, destination } = req.query;

    if (!source || !destination) {
      return res.status(400).json({
        error: "Source and destination are required",
      });
    }

    const price = await Price.findOne({
      source,
      destination,
    });

    if (!price) {
      return res.status(404).json({
        error: "Price not found",
      });
    }

    res.json(price);
  } catch (err) {
    res.status(500).json({
      error: err.message,
    });
  }
});

// =====================================================
// REQUEST RIDE
// =====================================================

app.post("/requestRide", async (req, res) => {
  try {
    const {
      source,
      destination,
      price,
      seatsAvailable,
      blockchainRideId,
    } = req.body;

    if (
      !source ||
      !destination ||
      price === undefined ||
      seatsAvailable === undefined
    ) {
      return res.status(400).json({
        error:
          "Source, destination, price and available seats are required",
      });
    }

    if (Number(price) <= 0) {
      return res.status(400).json({
        error: "Fare must be greater than 0",
      });
    }

    if (Number(seatsAvailable) <= 0) {
      return res.status(400).json({
        error: "Available seats must be greater than 0",
      });
    }

    const ride = await Ride.create({
    source,
    destination,
    price: Number(price),
    totalSeats: Number(seatsAvailable),
    seatsAvailable: Number(seatsAvailable),
    joinedPassengers: [],
    blockchainRideId,
    status: "requested",
  });

    res.status(201).json({
      message: "Ride created successfully",
      ride,
    });
  } catch (err) {
    console.error(err);

    res.status(500).json({
      error: err.message,
    });
  }
});


// GET ALL RIDES
app.get("/rides", async (req, res) => {
  try {
    const rides = await Ride.find().sort({ createdAt: -1 });

    res.json(rides);
  } catch (err) {
    console.error(err);

    res.status(500).json({
      error: err.message,
    });
  }
});

// =====================================================
// JOIN RIDE - UPDATE PASSENGER AND AVAILABLE SEATS
// =====================================================

app.post("/joinRide", async (req, res) => {
  try {
    const { rideId, passengerWallet } = req.body;

    if (!rideId || !passengerWallet) {
      return res.status(400).json({
        error: "Ride ID and passenger wallet are required",
      });
    }

    const ride = await Ride.findOneAndUpdate(
      {
        _id: rideId,
        status: "requested",
        seatsAvailable: { $gt: 0 },
        joinedPassengers: { $ne: passengerWallet.toLowerCase() },
      },
      {
        $inc: { seatsAvailable: -1 },
        $addToSet: {
          joinedPassengers: passengerWallet.toLowerCase(),
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!ride) {
      const existingRide = await Ride.findById(rideId);

      if (!existingRide) {
        return res.status(404).json({
          error: "Ride not found",
        });
      }

      return res.status(400).json({
        error: "No seats available or passenger already joined",
      });
    }

    res.json({
      message: "Ride joined successfully",
      totalSeats: ride.totalSeats,
      availableSeats: ride.seatsAvailable,
      joinedPassengers: ride.joinedPassengers,
      ride,
    });

  } catch (err) {
    console.error("Join Ride Error:", err);

    res.status(500).json({
      error: err.message,
    });
  }
});

// =====================================================
// ACCEPT RIDE
// =====================================================
app.post("/joinRide", async (req, res) => {
  try {
    const { rideId } = req.body;

    if (!rideId) {
      return res.status(400).json({ error: "Ride ID required" });
    }

    const ride = await Ride.findById(rideId);

    if (!ride) {
      return res.status(404).json({ error: "Ride not found" });
    }

    if (ride.status !== "requested") {
      return res.status(400).json({ error: "Ride is not available" });
    }

    if (ride.seatsAvailable <= 0) {
      return res.status(400).json({ error: "No seats available" });
    }

    ride.seatsAvailable -= 1;
    await ride.save();

    res.json({
      message: "Seat updated successfully",
      seatsAvailable: ride.seatsAvailable,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/acceptRide", async (req, res) => {
  try {
    const { rideId, driverWallet } = req.body;

    if (!rideId || !driverWallet) {
      return res.status(400).json({
        error: "Ride ID and driver wallet are required",
      });
    }

    const ride = await Ride.findById(rideId);

    if (!ride) {
      return res.status(404).json({
        error: "Ride not found",
      });
    }

    if (ride.status !== "requested") {
      return res.status(400).json({
        error: "Ride is not available",
      });
    }

    ride.status = "accepted";
    ride.driverWallet = driverWallet;

    await ride.save();

    res.json({
      message: "Ride accepted successfully",
      ride,
    });

  } catch (err) {
    console.error("Accept Ride Error:", err);

    res.status(500).json({
      error: err.message,
    });
  }
});


// =====================================================
// REJECT RIDE
// =====================================================

app.post("/rejectRide", async (req, res) => {
  try {
    const { rideId } = req.body;

    const ride = await Ride.findById(rideId);

    if (!ride) {
      return res.status(404).send("Ride not found");
    }

    ride.status = "rejected";

    await ride.save();

    res.json(ride);
  } catch (err) {
    res.status(500).json({
      error: err.message,
    });
  }
});

// =====================================================
// COMPLETE RIDE
// =====================================================

app.post("/completeRide", async (req, res) => {
  try {
    const { rideId } = req.body;

    const ride = await Ride.findById(rideId);

    if (!ride) {
      return res.status(404).send("Ride not found");
    }

    ride.status = "completed";

    await ride.save();

    // Make driver free again
    if (ride.driverId) {
      const driver = await Driver.findById(
        ride.driverId
      );

      if (driver) {
        driver.status = "free";
        await driver.save();
      }
    }

    res.send("Ride completed");
  } catch (err) {
    res.status(500).json({
      error: err.message,
    });
  }
});

 // UPDATE DRIVER LOCATION
app.post("/updateLocation", async (req, res) => {
  try {
    const { rideId, latitude, longitude } = req.body;

    if (!rideId || latitude == null || longitude == null) {
      return res.status(400).json({
        error: "Ride ID, latitude and longitude are required",
      });
    }

    const ride = await Ride.findById(rideId);

    if (!ride) {
      return res.status(404).json({
        error: "Ride not found",
      });
    }

    if (ride.status !== "accepted") {
      return res.status(400).json({
        error: "Ride must be accepted for tracking",
      });
    }

    ride.driverLocation = {
      latitude: Number(latitude),
      longitude: Number(longitude),
      updatedAt: new Date(),
    };

    await ride.save();

    res.json({
      message: "Driver location updated",
      location: ride.driverLocation,
    });
  } catch (err) {
    res.status(500).json({
      error: err.message,
    });
  }
});

// GET DRIVER LOCATION
app.get("/driverLocation/:rideId", async (req, res) => {
  try {
    const ride = await Ride.findById(req.params.rideId);

    if (!ride) {
      return res.status(404).json({
        error: "Ride not found",
      });
    }

    res.json({
      status: ride.status,
      location: ride.driverLocation,
    });
  } catch (err) {
    res.status(500).json({
      error: err.message,
    });
  }
});


// =====================================================
// RIDE STATUS
// =====================================================

app.get("/rideStatus/:rideId", async (req, res) => {
  try {
    const ride = await Ride.findById(
      req.params.rideId
    );

    if (!ride) {
      return res.status(404).send(
        "Ride not found"
      );
    }

    let driver = null;

    if (ride.driverId) {
      driver = await Driver.findById(
        ride.driverId
      );
    }

    res.json({
      ride,
      driver,
    });
  } catch (err) {
    res.status(500).json({
      error: err.message,
    });
  }
});

// =====================================================
// LOGIN
// =====================================================

app.post("/login", async (req, res) => {
  try {
    const { phone, password } = req.body;

    if (!phone || !password) {
      return res.status(400).send(
        "Phone and password are required"
      );
    }

    const driver = await Driver.findOne({
      phone,
      password,
    });

    if (!driver) {
      return res.status(401).send(
        "Invalid credentials"
      );
    }

    res.json(driver);
  } catch (err) {
    res.status(500).json({
      error: err.message,
    });
  }
});

// =====================================================
// PORT
// =====================================================

const PORT = 5000;

app.listen(PORT, () => {
  console.log(`🚗 Server running on http://localhost:${PORT}`);
});