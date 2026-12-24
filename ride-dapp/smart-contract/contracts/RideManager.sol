// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract RideManager {

    enum Status {
        Requested,
        Accepted,
        Completed,
        Cancelled
    }

    struct Ride {
        uint id;
        address rider;
        address driver;
        string pickup;
        string destination;
        uint fare;
        uint seats;
        uint availableSeats;
        Status status;
    }

    mapping(uint => Ride) private rides;

    // Ride ID => Passenger Address => Joined or not
    mapping(uint => mapping(address => bool)) public joinedPassengers;

    uint public rideCount;

    // 🚗 CREATE RIDE
    function createRide(
        string memory _pickup,
        string memory _destination,
        uint _fare,
        uint _seats
    ) public {
        require(bytes(_pickup).length > 0, "Pickup required");
        require(bytes(_destination).length > 0, "Destination required");
        require(_fare > 0, "Fare must be greater than 0");
        require(_seats > 0, "Seats must be greater than 0");

        rideCount++;

        rides[rideCount] = Ride(
            rideCount,
            msg.sender,
            address(0),
            _pickup,
            _destination,
            _fare,
            _seats,
            _seats,
            Status.Requested
        );
    }

    // 🚶 JOIN RIDE
    function joinRide(uint _id) public {
        require(_id > 0 && _id <= rideCount, "Ride does not exist");

        Ride storage ride = rides[_id];

        require(
            ride.status == Status.Requested,
            "Ride is not available"
        );

        require(
            ride.availableSeats > 0,
            "No seats available"
        );

        require(
            msg.sender != ride.rider,
            "Driver cannot join own ride"
        );

        require(
            !joinedPassengers[_id][msg.sender],
            "Already joined"
        );

        joinedPassengers[_id][msg.sender] = true;
        ride.availableSeats--;
    }

    // 🚕 ACCEPT RIDE
    function acceptRide(uint _id) public {
        require(_id > 0 && _id <= rideCount, "Ride does not exist");

        require(
            rides[_id].status == Status.Requested,
            "Ride not available"
        );

        rides[_id].driver = msg.sender;
        rides[_id].status = Status.Accepted;
    }

    // 💰 COMPLETE RIDE
    function completeRide(uint _id) public {
        require(_id > 0 && _id <= rideCount, "Ride does not exist");

        Ride storage ride = rides[_id];

        require(
            ride.status == Status.Accepted,
            "Ride not accepted"
        );

        require(
            msg.sender == ride.driver,
            "Only driver can complete ride"
        );

        ride.status = Status.Completed;
    }

    // ❌ CANCEL RIDE
    function cancelRide(uint _id) public {
        require(_id > 0 && _id <= rideCount, "Ride does not exist");

        Ride storage ride = rides[_id];

        require(
            msg.sender == ride.rider,
            "Only rider can cancel"
        );

        require(
            ride.status == Status.Requested,
            "Cannot cancel this ride"
        );

        ride.status = Status.Cancelled;
    }

    // 🔎 GET RIDE DETAILS
    function getRide(uint _id)
        public
        view
        returns (
            uint,
            address,
            address,
            string memory,
            string memory,
            uint,
            uint,
            uint,
            Status
        )
    {
        require(
            _id > 0 && _id <= rideCount,
            "Ride does not exist"
        );

        Ride memory ride = rides[_id];

        return (
            ride.id,
            ride.rider,
            ride.driver,
            ride.pickup,
            ride.destination,
            ride.fare,
            ride.seats,
            ride.availableSeats,
            ride.status
        );
    }

    // 📊 GET TOTAL RIDES
    function getRideCount() public view returns (uint) {
        return rideCount;
    }
}