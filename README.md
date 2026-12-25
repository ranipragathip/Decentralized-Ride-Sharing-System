# Decentralized Ride-Sharing System

A Decentralized Ride-Sharing System is a new approach that uses blockchain, peer-to-peer networking, and smart contracts to remove the dependence on centralized companies. Instead of relying on a single authority, riders and drivers can interact directly in a trustless, transparent, and community-governed ecosystem.

This project combines a React frontend, an Express + MongoDB backend, and a Hardhat-based smart contract. MetaMask is used as the wallet for on-chain payments and ride lifecycle actions.

## Features

- Ride request flow with on-chain escrow and payout
- Driver acceptance and ride completion tracked both on-chain and off-chain
- Price lookup for source and destination pairs
- Driver authentication with availability status
- MetaMask wallet connection with local Hardhat network support

## Architecture

```mermaid
flowchart LR
	subgraph Client
		UI[React Frontend]
		MM[MetaMask Wallet]
	end

	subgraph Backend
		API[Express API]
		DB[(MongoDB)]
	end

	subgraph Blockchain
		HH[Hardhat Local Node]
		SC[RideManager.sol]
	end

	UI -->|HTTP| API
	API --> DB
	UI -->|ethers.js| SC
	MM --> UI
	SC --> HH
```

## Tech Stack

- Frontend: React, ethers.js, axios
- Backend: Node.js, Express, MongoDB (Mongoose)
- Smart Contracts: Solidity, Hardhat
- Wallet: MetaMask

## Project Structure

```
ride-dapp/
	backend/         Express API + MongoDB models
	frontend/        React UI
	smart-contract/  Hardhat project + Solidity contracts
```

## Running Locally

### Prerequisites

- Node.js 18+ and npm
- MongoDB (local or hosted)
- MetaMask browser extension

### 1) Install dependencies

```bash
cd ride-dapp/backend
npm install

cd ../frontend
npm install

cd ../smart-contract
npm install
```

### 2) Start local blockchain

```bash
cd ride-dapp/smart-contract
npx hardhat node
```

### 3) Deploy the contract

In a new terminal:

```bash
cd ride-dapp/smart-contract
npx hardhat run scripts/deploy.js --network localhost
```

Copy the deployed address into `ride-dapp/frontend/src/blockchain.js` as `CONTRACT_ADDRESS`.

MetaMask: add the Hardhat network (RPC: http://127.0.0.1:8545, Chain ID: 31337).

### 4) Configure backend

Create a `.env` file in `ride-dapp/backend`:

```
Example local MongoDB connection:
mongodb://localhost:27017/ride_dapp
```

### 5) Start backend

```bash
cd ride-dapp/backend
node server.js
```

Optional (auto-reload):

```bash
npx nodemon server.js
```

### 6) Start frontend

```bash
cd ride-dapp/frontend
npm start
```

Open http://localhost:3000

## Initial Data (MongoDB)

Seed basic data in MongoDB for a smooth demo:

- A driver document (phone, password, name, vehicle)
- Price documents for common source/destination pairs

The backend uses these collections:

- `drivers`
- `prices`
- `rides`

## Smart Contract Notes

- `createRide()` holds ETH in escrow
- `acceptRide(id)` assigns a driver on-chain
- `completeRide(id)` releases funds to the driver



