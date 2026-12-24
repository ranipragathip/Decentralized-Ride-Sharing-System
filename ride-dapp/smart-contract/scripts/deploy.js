const hre = require("hardhat");

async function main() {
  const RideManager = await hre.ethers.getContractFactory("RideManager");
  const contract = await RideManager.deploy();

  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log("Contract deployed to:", address);
}

main();