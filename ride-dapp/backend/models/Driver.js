// models/Driver.js
const mongoose = require("mongoose");

const driverSchema = new mongoose.Schema({
  name: String,
  phone: String,
  password: String,
  vehicle: String,
  vehicleNumber: String,
  wallet: String,
  status: { type: String, default: "available" },
  rating: Number
});

module.exports = mongoose.model("Driver", driverSchema);