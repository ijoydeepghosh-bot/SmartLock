
let rooms = [];

const API_URL = "/api/rooms";

const roomTableBody = document.getElementById("roomTableBody");
const roomModal = document.getElementById("roomModal");
const roomForm = document.getElementById("roomForm");

let editingRoomId = null;

// Convert backend data into frontend format
function formatRoom(room) {
    return {
        id: room.room_id,
        number: room.room_number,
        building: room.building,
        capacity: room.capacity,
        occupied: room.occupied
    };
}

// Fetch rooms from Flask API
async function loadRooms() {
    try {
        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error("Failed to fetch rooms");
        }

        const data = await response.json();

        rooms = data.map(formatRoom);

        searchRooms();

    } catch (error) {
        console.error("Error loading rooms:", error);
        alert("Unable to load rooms from the database.");
    }
}

function getRoomStatus(room) {
    if (room.occupied === 0) return "Available";
    if (room.occupied === room.capacity) return "Full";
    return "Partially Occupied";
}

function displayRooms(list = rooms) {
    roomTableBody.replaceChildren();

    document.getElementById("roomEmptyMessage").style.display =
        list.length === 0 ? "block" : "none";

    list.forEach(room => {
        const row = document.createElement("tr");
        const status = getRoomStatus(room);

        const values = [
            room.number,
            room.building,
            room.capacity,
            room.occupied
        ];

        values.forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        const statusCell = document.createElement("td");
        const statusBadge = document.createElement("span");

        statusBadge.className = "room-status " +
            (status === "Available" ? "available" :
             status === "Full" ? "full" : "partial");

        statusBadge.textContent = status;
        statusCell.appendChild(statusBadge);
        row.appendChild(statusCell);

        const actionCell = document.createElement("td");

        const editButton = document.createElement("button");
        editButton.textContent = "Edit";
        editButton.className = "room-action-btn edit-room";
        editButton.addEventListener("click", () => editRoom(room.id));

        const deleteButton = document.createElement("button");
        deleteButton.textContent = "Delete";
        deleteButton.className = "room-action-btn delete-room";
        deleteButton.addEventListener("click", () => deleteRoom(room.id));

        actionCell.append(editButton, deleteButton);
        row.appendChild(actionCell);

        roomTableBody.appendChild(row);
    });

    updateRoomStatistics();
}

function updateRoomStatistics() {
    const total = rooms.length;

    const occupied = rooms.filter(room =>
        room.occupied > 0
    ).length;

    const available = total - occupied;

    document.getElementById("totalRooms").textContent = total;
    document.getElementById("occupiedRooms").textContent = occupied;
    document.getElementById("availableRooms").textContent = available;
}

function openRoomModal() {
    roomModal.style.display = "flex";
}

function closeRoomModal() {
    roomModal.style.display = "none";
    roomForm.reset();
    editingRoomId = null;

    document.getElementById("roomModalTitle").textContent =
        "Add New Room";
}

document.getElementById("openRoomModal")
    .addEventListener("click", () => {
        closeRoomModal();
        openRoomModal();
    });

document.getElementById("closeRoomModal")
    .addEventListener("click", closeRoomModal);

// Edit room
function editRoom(id) {
    const room = rooms.find(item => item.id === id);

    if (!room) return;

    editingRoomId = id;

    document.getElementById("roomNumber").value = room.number;
    document.getElementById("buildingName").value = room.building;
    document.getElementById("roomCapacity").value = room.capacity;
    document.getElementById("occupiedCount").value = room.occupied;

    document.getElementById("roomModalTitle").textContent =
        "Edit Room";

    openRoomModal();
}

// Delete room
async function deleteRoom(id) {
    if (!confirm("Are you sure you want to delete this room?")) {
        return;
    }

    try {
        const response = await fetch(`${API_URL}/${id}`, {
            method: "DELETE"
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Failed to delete room");
        }

        alert("Room deleted successfully!");

        await loadRooms();

    } catch (error) {
        console.error("Error deleting room:", error);
        alert(error.message);
    }
}

// Add or update room
roomForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const number = document.getElementById("roomNumber").value.trim();
    const building = document.getElementById("buildingName").value.trim();

    const capacity = Number(
        document.getElementById("roomCapacity").value
    );

    const occupied = Number(
        document.getElementById("occupiedCount").value
    );

    if (!number || !building ||
        !Number.isInteger(capacity) ||
        !Number.isInteger(occupied) ||
        capacity < 1 ||
        occupied < 0 ||
        occupied > capacity) {

        alert(
            "Please enter valid room details. Occupied students cannot exceed capacity."
        );
        return;
    }

    const duplicate = rooms.some(room =>
        room.number.toLowerCase() === number.toLowerCase() &&
        room.building.toLowerCase() === building.toLowerCase() &&
        room.id !== editingRoomId
    );

    if (duplicate) {
        alert("This room already exists in this building.");
        return;
    }

    const roomData = {
        room_number: number,
        building: building,
        capacity: capacity,
        occupied: occupied
    };

    try {
        let response;

        if (editingRoomId !== null) {
            // Update existing room
            response = await fetch(`${API_URL}/${editingRoomId}`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(roomData)
            });

        } else {
            // Add new room
            response = await fetch(API_URL, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(roomData)
            });
        }

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Failed to save room");
        }

        alert(
            editingRoomId !== null
                ? "Room updated successfully!"
                : "Room added successfully!"
        );

        closeRoomModal();

        await loadRooms();

    } catch (error) {
        console.error("Error saving room:", error);
        alert(error.message);
    }
});

// Search rooms
function searchRooms() {
    const query = document.getElementById("searchRoom")
        .value.toLowerCase();

    const filteredRooms = rooms.filter(room =>
        room.number.toLowerCase().includes(query) ||
        room.building.toLowerCase().includes(query)
    );

    displayRooms(filteredRooms);
}

document.getElementById("searchRoom")
    .addEventListener("input", searchRooms);

// Load rooms when the page opens
loadRooms();
