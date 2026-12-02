
const API_URL = "/api/access-logs";

const logsTableBody = document.getElementById("logsTableBody");
const emptyMessage = document.getElementById("logsEmptyMessage");
const searchInput = document.getElementById("searchLogs");
const statusFilter = document.getElementById("statusFilter");

let accessLogs = [];

// Convert the backend's 1/0 value into readable status.
function getResult(log) {
    return Number(log.access_granted) === 1
        ? "Granted"
        : "Denied";
}

// Fetch real access logs from Flask.
async function fetchAccessLogs() {
    emptyMessage.textContent = "Loading access logs...";
    emptyMessage.style.display = "block";

    try {
        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error(`HTTP error: ${response.status}`);
        }

        accessLogs = await response.json();

        updateLogStatistics();
        filterLogs();
    } catch (error) {
        console.error("Failed to load access logs:", error);

        logsTableBody.replaceChildren();
        emptyMessage.textContent =
            "Unable to load access logs. Please try again.";
        emptyMessage.style.display = "block";
    }
}

// Update total, granted, and denied statistics.
function updateLogStatistics() {
    const total = accessLogs.length;

    const granted = accessLogs.filter(
        log => getResult(log) === "Granted"
    ).length;

    const denied = accessLogs.filter(
        log => getResult(log) === "Denied"
    ).length;

    document.getElementById("totalAttempts").textContent = total;
    document.getElementById("grantedAttempts").textContent = granted;
    document.getElementById("deniedAttempts").textContent = denied;
}

// Display the logs in the table.
function displayLogs(list) {
    logsTableBody.replaceChildren();

    emptyMessage.textContent = "No access records found.";
    emptyMessage.style.display =
        list.length === 0 ? "block" : "none";

    list.forEach(log => {
        const row = document.createElement("tr");

        const values = [
            log.log_id,
            log.student_id ?? "N/A",
            log.name ?? "Unknown User",
            log.timestamp ?? "N/A",
            log.access_method ?? "N/A"
        ];

        values.forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        // Result badge
        const result = getResult(log);
        const resultCell = document.createElement("td");
        const badge = document.createElement("span");

        badge.className = "access-result " + result.toLowerCase();
        badge.textContent = result;

        resultCell.appendChild(badge);
        row.appendChild(resultCell);

        // Reason
        const reasonCell = document.createElement("td");
        reasonCell.textContent = log.reason ?? "—";
        row.appendChild(reasonCell);

        logsTableBody.appendChild(row);
    });
}

// Search and filter the access logs.
function filterLogs() {
    const query = searchInput.value.trim().toLowerCase();
    const status = statusFilter.value;

    const filteredLogs = accessLogs.filter(log => {
        const name = (log.name ?? "").toLowerCase();
        const studentId = (log.student_id ?? "").toLowerCase();
        const method = (log.access_method ?? "").toLowerCase();
        const reason = (log.reason ?? "").toLowerCase();

        const matchesSearch =
            name.includes(query) ||
            studentId.includes(query) ||
            method.includes(query) ||
            reason.includes(query);

        const matchesStatus =
            status === "All" || getResult(log) === status;

        return matchesSearch && matchesStatus;
    });

    displayLogs(filteredLogs);
}

// Search as the user types.
searchInput.addEventListener("input", filterLogs);

// Filter when the status changes.
statusFilter.addEventListener("change", filterLogs);

// Load data when the page opens.
fetchAccessLogs();
