const { buildModule } = require("@nomicfoundation/hardhat-ignition/modules");

module.exports = buildModule("RideManagerModule", (m) => {
  const rideManager = m.contract("RideManager");

  return { rideManager };
});