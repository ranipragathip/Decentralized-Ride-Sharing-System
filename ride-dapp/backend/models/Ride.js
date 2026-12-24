
const mongoose = require("mongoose");

const rideSchema = new mongoose.Schema(
  {
    source: {
      type: String,
      required: true,
    },

    destination: {
      type: String,
      required: true,
    },

    price: {
      type: Number,
      required: true,
    },

    totalSeats: {
      type: Number,
      required: true,
      default: 4,
    },

    seatsAvailable: {
      type: Number,
      required: true,
    },

    joinedPassengers: {
      type: [String],
      default: [],
    },

    blockchainRideId: {
      type: String,
    },

    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Driver",
    },

    driverWallet: {
      type: String,
      default: null,
    },

    driverLocation: {
      latitude: { type: Number, default: null },
      longitude: { type: Number, default: null },
      updatedAt: { type: Date, default: null },
    },

    status: {
      type: String,
      enum: [
        "requested",
        "accepted",
        "rejected",
        "completed",
      ],
      default: "requested",
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Ride", rideSchema);
