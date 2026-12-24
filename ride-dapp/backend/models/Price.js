// models/Price.js
const mongoose = require("mongoose");

const priceSchema = new mongoose.Schema({
  source: String,
  destination: String,
  price: Number
});

module.exports = mongoose.model("Price", priceSchema);