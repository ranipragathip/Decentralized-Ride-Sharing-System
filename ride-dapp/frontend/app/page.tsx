"use client";

import { useEffect, useState } from "react";
import { ethers } from "ethers";

const CONTRACT_ADDRESS =
  "0x5FbDB2315678afecb367f032d93F642f64180aa3";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

const ABI = [
  "function createRide(string _pickup,string _destination,uint256 _fare,uint256 _seats) public",
  "function joinRide(uint256 _id) public",
  "function joinedPassengers(uint256,address) view returns (bool)",
  "function acceptRide(uint256 _id) public",
  "function completeRide(uint256 _id) public",
  "function cancelRide(uint256 _id) public",
  "function getRideCount() public view returns (uint256)",
  "function getRide(uint256 _id) public view returns (uint256,address,address,string,string,uint256,uint256,uint256,uint8)"
];


type Ride = {
  mongoId: string;
  id: number;
  from: string;
  to: string;
  fare: number;
  seats: number;
  availableSeats: number;
  status: string;
  driverWallet?: string;
  _id?: string;
};

export default function Home() {
  const [account, setAccount] = useState("");
  const [role, setRole] = useState<"driver" | "passenger" | null>(null);
  const [rides, setRides] = useState<Ride[]>([]);
  const [newRideIds, setNewRideIds] = useState<string[]>([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [fare, setFare] = useState("");
  const [seats, setSeats] = useState("4");
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [tracking, setTracking] = useState(false);
  const [trackingRideId, setTrackingRideId] = useState("");
  const [driverLocation, setDriverLocation] = useState<any>(null);
  const [locationLoading, setLocationLoading] = useState(false);

  
  // Load only newly created rides from MongoDB
async function loadRides() {
  try {
    setLoading(true);

    const response = await fetch(`${API_URL}/rides`, {
      cache: "no-store",
    });

    if (!response.ok) {
      throw new Error("Unable to get rides from backend");
    }

    const data = await response.json();

    const formattedRides: Ride[] = data.map((r: any) => ({
     mongoId: r._id,
    id: Number(r.blockchainRideId || 0),
    from: r.source,
    to: r.destination,
    fare: Number(r.price),
    seats: Number(r.seatsAvailable),
    availableSeats: Number(r.seatsAvailable),
    status: r.status || "requested",
     driverWallet: r.driverWallet || "",
}));

setRides(formattedRides);
      
  } catch (error) {
    console.error("Load rides error:", error);
    alert("Cannot load rides. Check MongoDB backend on port 5000.");
  } finally {
    setLoading(false);
  }
}

  // Connect MetaMask
  async function connect() {
    try {
      const ethereum = (window as any).ethereum;

      if (!ethereum) {
        alert("Please install MetaMask!");
        return;
      }

      const provider = new ethers.BrowserProvider(ethereum);

      await provider.send("eth_requestAccounts", []);

      const signer = await provider.getSigner();
      const address = await signer.getAddress();

      setAccount(address);
      setRole(null);
      alert("Wallet connected successfully!");
    } catch (error: any) {
      console.error(error);
      alert(error.shortMessage || error.message || "Wallet connection failed");
    }
  }

  // Create ride on Blockchain and save in MongoDB
  async function createRide() {
    if (creating) return;

    if (!from.trim() || !to.trim() || !fare.trim() || !seats.trim()) {
      alert("Please fill all details");
      return;
    }

    const fareNumber = Number(fare);
    const seatsNumber = Number(seats);

    if (!Number.isFinite(fareNumber) || fareNumber <= 0) {
      alert("Enter a valid fare greater than 0");
      return;
    }

    if (!Number.isInteger(seatsNumber) || seatsNumber <= 0) {
      alert("Enter a valid number of seats");
      return;
    }

    try {
      setCreating(true);

      const ethereum = (window as any).ethereum;

      if (!ethereum) {
        throw new Error("MetaMask is not installed");
      }

      const provider = new ethers.BrowserProvider(ethereum);

      await provider.send("eth_requestAccounts", []);

      const network = await provider.getNetwork();

      if (network.chainId !== 31337n) {
        throw new Error("Please select Hardhat Local network in MetaMask");
      }

      const signer = await provider.getSigner();

      setAccount(await signer.getAddress());

      const contract = new ethers.Contract(
        CONTRACT_ADDRESS,
        ABI,
        signer
      );

      // Send blockchain transaction
      const tx = await contract.createRide(
        from.trim(),
        to.trim(),
        ethers.parseEther(fare),
        BigInt(seatsNumber)
      );

      await tx.wait();

      // Get blockchain ride ID
      const count = await contract.getRideCount();
      const blockchainRideId = count.toString();

      // Save ride in MongoDB
      const response = await fetch(`${API_URL}/requestRide`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          source: from.trim(),
          destination: to.trim(),
          price: fareNumber,
          seatsAvailable: seatsNumber,
          blockchainRideId,
        }),
      });

      const result = await response.json();
      setNewRideIds((previous) => [...previous, result.ride._id]);

      if (!response.ok) {
        throw new Error(
          "Blockchain transaction succeeded, but MongoDB save failed: " +
          (result.error || "Backend error")
        );
      }

      alert("Ride created on Blockchain and saved in MongoDB!");

      setFrom("");
      setTo("");
      setFare("");
      setSeats("4");

      await loadRides();

    } catch (error: any) {
      console.error("Create ride error:", error);

      alert(
        error.shortMessage ||
        error.message ||
        "Ride creation failed"
      );
    } finally {
      setCreating(false);
    }
  }

  
async function joinRide(id: number, mongoId: string) {
  try {
    if (!id || !mongoId) {
      alert("Ride ID is missing");
      return;
    }

    const ethereum = (window as any).ethereum;
    if (!ethereum) {
      throw new Error("MetaMask is not installed");
    }

    const provider = new ethers.BrowserProvider(ethereum);
    await provider.send("eth_requestAccounts", []);

    const signer = await provider.getSigner();
    const passengerWallet = await signer.getAddress();

    const contract = new ethers.Contract(
      CONTRACT_ADDRESS,
      ABI,
      signer
    );

    // Check Blockchain join status
    const alreadyJoined = await contract.joinedPassengers(
      id,
      passengerWallet
    );

    if (!alreadyJoined) {
      const tx = await contract.joinRide(id);
      await tx.wait();
    }

    // Update MongoDB
    const response = await fetch(`${API_URL}/joinRide`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        rideId: mongoId,
        passengerWallet,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Seat update failed");
    }

    alert(
      alreadyJoined
        ? "Ride details synchronized successfully!"
        : "Ride joined successfully!"
    );

    await loadRides();

  } catch (error: any) {
    console.error("Join Ride Error:", error);
    alert(error.shortMessage || error.message || "Join failed");
  }
}



async function acceptRide(id: number, mongoId: string) {
  try {
    if (!id || !mongoId) {
      alert("Ride ID is missing");
      return;
    }

    const ethereum = (window as any).ethereum;

    if (!ethereum) {
      throw new Error("MetaMask is not installed");
    }

    const provider = new ethers.BrowserProvider(ethereum);
    await provider.send("eth_requestAccounts", []);

    const signer = await provider.getSigner();

    const contract = new ethers.Contract(
      CONTRACT_ADDRESS,
      ABI,
      signer
    );

    // 1. Accept ride on Blockchain
    const rideData = await contract.getRide(id);
    console.log("Blockchain Ride Data:", rideData);
    const tx = await contract.acceptRide(id);
    await tx.wait();

    // 2. Update ride status in MongoDB
    console.log("Mongo Ride ID:", mongoId);
    console.log("Driver Wallet:", await signer.getAddress());
    const driverWallet = await signer.getAddress();
    console.log("Mongo ID:", mongoId);
    console.log("Driver Wallet:", driverWallet);
    const response = await fetch(`${API_URL}/acceptRide`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
      rideId: mongoId,
      driverWallet: driverWallet,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "MongoDB update failed");
    }

    // 3. Refresh rides
    await loadRides();

    alert("Ride accepted successfully!");

  } catch (error: any) {
    console.error("Accept Ride Error:", error);
    alert(error.shortMessage || error.message || "Accept failed");
  }
}

async function completeRide(id: number, mongoId: string) {
  try {
    if (!id || !mongoId) {
      alert("Ride ID is missing");
      return;
    }

    const ethereum = (window as any).ethereum;

    if (!ethereum) {
      throw new Error("MetaMask is not installed");
    }

    const provider = new ethers.BrowserProvider(ethereum);
    await provider.send("eth_requestAccounts", []);

    const signer = await provider.getSigner();

    const contract = new ethers.Contract(
      CONTRACT_ADDRESS,
      ABI,
      signer
    );

    // 1. Complete ride on Blockchain
    const tx = await contract.completeRide(id);
    await tx.wait();

    // 2. Update MongoDB
    const response = await fetch(`${API_URL}/completeRide`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ rideId: mongoId }),
    });

    const data = await response.text();

if (!response.ok) {
  throw new Error(data || "MongoDB update failed");
}

    // 3. Refresh rides
    await loadRides();

    alert("Ride completed successfully!");

  } catch (error: any) {
    console.error("Complete Ride Error:", error);
    alert(error.shortMessage || error.message || "Complete failed");
  }
}

const [watchId, setWatchId] = useState<number | null>(null);

async function viewDriverLocation(mongoId: string) {
  try {
    setLocationLoading(true);
    setTrackingRideId(mongoId);

    const response = await fetch(
      `${API_URL}/driverLocation/${mongoId}`,
      { cache: "no-store" }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Unable to get driver location");
    }

    if (
      data.location?.latitude == null ||
      data.location?.longitude == null
    ) {
      alert("Driver location is not available yet. Please try again.");
      return;
    }

    setDriverLocation(data.location);
  } catch (error: any) {
    console.error("Driver location error:", error);
    alert(error.message || "Unable to get driver location");
  } finally {
    setLocationLoading(false);
  }
}

useEffect(() => {
  if (!trackingRideId) return;

  const interval = setInterval(async () => {
    try {
      const response = await fetch(
        `${API_URL}/driverLocation/${trackingRideId}`,
        { cache: "no-store" }
      );

      const data = await response.json();

      if (
        response.ok &&
        data.location?.latitude != null &&
        data.location?.longitude != null
      ) {
        setDriverLocation(data.location);
      }
    } catch (error) {
      console.error("Live location refresh error:", error);
    }
  }, 3000);

  return () => clearInterval(interval);
}, [trackingRideId]);

async function startLiveTracking(mongoId: string) {
  if (!navigator.geolocation) {
    alert("GPS is not supported");
    return;
  }

  const id = navigator.geolocation.watchPosition(
    async (position) => {
      try {
        const response = await fetch(`${API_URL}/updateLocation`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            rideId: mongoId,
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          }),
        });

        if (!response.ok) {
          console.error("Location update failed");
        }
      } catch (error) {
        console.error("GPS update error:", error);
      }
    },
    (error) => {
      console.error("GPS error:", error);
      alert("Please allow location permission");
      setTracking(false);
    },
    {
      enableHighAccuracy: true,
      maximumAge: 5000,
      timeout: 10000,
    }
  );

  setWatchId(id);
  setTracking(true);
}
function stopLiveTracking() {
  if (watchId !== null) {
    navigator.geolocation.clearWatch(watchId);
    setWatchId(null);
  }

  setTracking(false);
  alert("Live tracking stopped");
}

  // Load MongoDB rides when page opens
  useEffect(() => {
    loadRides();
  }, []);

const inputStyle = {
  width: "100%",
  boxSizing: "border-box" as const,
  padding: 12,
  marginBottom: 12,
  border: "1px solid #ddd4f5",
  borderRadius: 8,
  outline: "none",
  fontSize: 14,
};

const primaryButton = {
  padding: "11px 18px",
  background: "#7041c5",
  color: "white",
  border: "none",
  borderRadius: 8,
  cursor: "pointer",
  marginBottom: 10,
};

const actionButton = (background: string) => ({
  padding: "10px 15px",
  background,
  color: "white",
  border: "none",
  borderRadius: 8,
  cursor: "pointer",
  marginTop: 10,
  marginRight: 8,
});


  
return (
  <div
    style={{
      minHeight: "100vh",
      padding: "30px 20px",
      background: "#f8f7ff",
      color: "#25213b",
      fontFamily: "Arial, sans-serif",
      maxWidth: 1100,
      margin: "auto",
    }}
  >
    {/* HEADER */}
    <div style={{
      display: "flex",
      justifyContent: "space-between",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 12,
      padding: "15px 20px",
      background: "white",
      borderRadius: 14,
      boxShadow: "0 2px 12px #e9e5f5",
    }}>
      <h2 style={{ color: "#7041c5", margin: 0 }}>
        🚕 RideChain
      </h2>

      <button
        onClick={connect}
        style={{
          padding: "11px 18px",
          background: "#7041c5",
          color: "white",
          border: "none",
          borderRadius: 8,
          cursor: "pointer",
        }}
      >
        {account
          ? account.slice(0, 10) + "..."
          : "Connect Wallet"}
      </button>
    </div>

    {/* HERO SECTION */}
    <div style={{
      marginTop: 25,
      padding: "35px 25px",
      background: "#eee8ff",
      borderRadius: 16,
      textAlign: "center",
    }}>
      <h1 style={{
        color: "#4f2b91",
        fontSize: 30,
        marginBottom: 10,
      }}>
        Smart Rides, Shared Future
      </h1>

      <p style={{ color: "#625879", lineHeight: 1.7 }}>
        A Decentralized Ride Pooling System
        Powered by Blockchain Technology.
      </p>

      <div style={{ fontSize: 48, margin: "15px 0" }}>
        🚗
      </div>

      <p style={{ color: "#625879" }}>
        Secure • Transparent • Affordable
      </p>
    </div>

    {/* ROLE SELECTION */}
    {account && (
      <div style={{
        marginTop: 22,
        padding: 22,
        background: "white",
        borderRadius: 14,
        boxShadow: "0 2px 10px #e9e5f5",
      }}>
        <h3 style={{ color: "#7041c5" }}>
          Select Your Role
        </h3>

        <div style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 12,
        }}>
          <button
            onClick={() => setRole("driver")}
            style={{
              padding: 12,
              background: role === "driver" ? "#7041c5" : "#eee8ff",
              color: role === "driver" ? "white" : "#7041c5",
              border: "none",
              borderRadius: 8,
              cursor: "pointer",
            }}
          >
            🚘 Continue as Driver
          </button>

          <button
            onClick={() => setRole("passenger")}
            style={{
              padding: 12,
              background: role === "passenger" ? "#7041c5" : "#eee8ff",
              color: role === "passenger" ? "white" : "#7041c5",
              border: "none",
              borderRadius: 8,
              cursor: "pointer",
            }}
          >
            🧑 Continue as Passenger
          </button>
        </div>
      </div>
    )}

    {/* CREATE RIDE */}
    {account && role === "driver" && (
      <div style={{
        marginTop: 22,
        padding: 22,
        background: "white",
        borderRadius: 14,
        boxShadow: "0 2px 10px #e9e5f5",
      }}>
        <h2 style={{ color: "#7041c5" }}>
          Create a Ride
        </h2>

        <input
          placeholder="From"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          style={inputStyle}
        />

        <input
          placeholder="To"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          style={inputStyle}
        />

        <input
          type="number"
          placeholder="Fare in ETH eg 0.01"
          value={fare}
          onChange={(e) => setFare(e.target.value)}
          style={inputStyle}
        />

        <input
          type="number"
          placeholder="Number of Seats"
          value={seats}
          onChange={(e) => setSeats(e.target.value)}
          style={inputStyle}
        />

        <button
          onClick={createRide}
          disabled={creating}
          style={primaryButton}
        >
          {creating ? "Creating..." : "Create Ride"}
        </button>
      </div>
    )}

    {/* ALL RIDES */}
    <div style={{ marginTop: 25 }}>
      <h2 style={{ color: "#4f2b91" }}>
        Available Rides
      </h2>

      <button
        onClick={loadRides}
        disabled={loading}
        style={primaryButton}
      >
        {loading ? "Loading..." : "↻ Refresh Rides"}
      </button>

      {loading && <p>Loading rides...</p>}

      {!loading && rides.length === 0 && (
        <p style={{
          background: "white",
          padding: 20,
          borderRadius: 12,
          color: "#777",
        }}>
          No rides found in MongoDB.
        </p>
      )}

      {rides.map((r) => (
        <div
          key={r.mongoId}
          style={{
            background: "white",
            padding: 20,
            borderRadius: 14,
            marginTop: 15,
            boxShadow: "0 2px 10px #e9e5f5",
            borderLeft: "4px solid #8b5cf6",
          }}
        >
          <h3 style={{ color: "#4f2b91" }}>
            📍 {r.from} ➜ {r.to}
          </h3>

          <p>Fare: {r.fare} ETH</p>
          <p>Total Seats: {r.seats}</p>
          <p>Available Seats: {r.availableSeats}</p>
          <p>Status: {r.status}</p>

          {/* DRIVER LIVE LOCATION MAP */}
          {trackingRideId === r.mongoId && driverLocation && (
            <div style={{ marginTop: 15 }}>
              <h3>Driver Live Location</h3>

              <iframe
                title="Driver Location Map"
                width="100%"
                height="300"
                style={{ border: 0, borderRadius: 10 }}
                loading="lazy"
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${driverLocation.longitude - 0.002}%2C${driverLocation.latitude - 0.002}%2C${driverLocation.longitude + 0.002}%2C${driverLocation.latitude + 0.002}&layer=mapnik&marker=${driverLocation.latitude}%2C${driverLocation.longitude}`}
              />

              <p>Driver Latitude: {driverLocation.latitude}</p>
              <p>Driver Longitude: {driverLocation.longitude}</p>
            </div>
          )}

          {/* JOIN RIDE */}
          {r.id > 0 &&
            r.status === "requested" &&
            role === "passenger" && (
              <button
                onClick={() => joinRide(r.id, r.mongoId)}
                style={actionButton("#e8a326")}
              >
                Join Ride
              </button>
            )}

          {/* ACCEPT RIDE */}
          {r.id > 0 &&
            r.status === "requested" &&
            role === "driver" && (
              <button
                onClick={() => acceptRide(r.id, r.mongoId)}
                style={actionButton("#7041c5")}
              >
                Accept Ride
              </button>
            )}

          {/* TRACK DRIVER */}
          {r.id > 0 &&
            r.status === "accepted" &&
            role === "passenger" && (
              <button
                onClick={() => viewDriverLocation(r.mongoId)}
                style={actionButton("#16a36a")}
              >
                {locationLoading && trackingRideId === r.mongoId
                  ? "Loading Location..."
                  : "Track Driver"}
              </button>
            )}

          {/* COMPLETE RIDE */}
          {r.id > 0 &&
            r.status === "accepted" &&
            role === "driver" && (
              <>
                <button
                  onClick={() => completeRide(r.id, r.mongoId)}
                  style={actionButton("#7041c5")}
                >
                  Complete Ride
                </button>

                {/* LIVE TRACKING */}
                {account.toLowerCase() ===
                  r.driverWallet?.toLowerCase() && (
                  <button
                    onClick={() =>
                      tracking
                        ? stopLiveTracking()
                        : startLiveTracking(r.mongoId)
                    }
                    style={actionButton(
                      tracking ? "#dc2626" : "#16a36a"
                    )}
                  >
                    {tracking ? "Stop Tracking" : "Start Tracking"}
                  </button>
                )}
              </>
            )}
        </div>
      ))}
    </div>

    {/* FOOTER */}
    <div style={{
      marginTop: 35,
      padding: 18,
      textAlign: "center",
      color: "#817895",
      borderTop: "1px solid #e5ddf5",
    }}>
      RideChain | Decentralized Ride Pooling using Blockchain
    </div>
  </div>
);
}
