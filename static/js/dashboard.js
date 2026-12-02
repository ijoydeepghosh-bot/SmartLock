document.addEventListener("DOMContentLoaded", () => {
    loadDashboard();
});

async function loadDashboard() {
    try {
        // Fetch student and access-log data
        const [studentsResponse, logsResponse] = await Promise.all([
            fetch("/api/students"),
            fetch("/api/access-logs")
        ]);

        if (!studentsResponse.ok || !logsResponse.ok) {
            throw new Error("Failed to fetch dashboard data");
        }

        const students = await studentsResponse.json();
        const logs = await logsResponse.json();

        updateStudentStats(students);
        updateAccessStats(logs);
        renderRecentActivity(logs);

    } catch (error) {
        console.error("Dashboard loading error:", error);
    }
}


// Update student statistics
function updateStudentStats(students) {
    const totalStudents = students.length;

    const activeStudents = students.filter(
        student => Number(student.is_active) === 1
    ).length;

    const inactiveStudents = totalStudents - activeStudents;

    document.getElementById("totalStudents").textContent = totalStudents;

    // Optional counters, if these elements exist in your HTML
    const activeElement = document.getElementById("activeStudents");
    const inactiveElement = document.getElementById("inactiveStudents");

    if (activeElement) {
        activeElement.textContent = activeStudents;
    }

    if (inactiveElement) {
        inactiveElement.textContent = inactiveStudents;
    }
}


// Update access statistics
function updateAccessStats(logs) {
    const successfulEntries = logs.filter(
        log => Number(log.access_granted) === 1
    ).length;

    const rejectedAttempts = logs.filter(
        log => Number(log.access_granted) === 0
    ).length;

    document.getElementById("successfulEntries").textContent =
        successfulEntries;

    document.getElementById("rejectedAttempts").textContent =
        rejectedAttempts;
}


// Display recent access activity
function renderRecentActivity(logs) {
    const tableBody = document.getElementById("recentActivity");

    if (!tableBody) {
        return;
    }

    tableBody.innerHTML = "";

    // Show the latest 5 attempts
    const recentLogs = logs.slice(0, 5);

    if (recentLogs.length === 0) {
        tableBody.innerHTML = `
            <tr>
                <td colspan="5">No access activity found.</td>
            </tr>
        `;
        return;
    }

    recentLogs.forEach(log => {
        const studentName = log.name || "Unknown student";
        const studentId = log.student_id || "N/A";
        const method = log.access_method || "N/A";
        const status = Number(log.access_granted) === 1
            ? "Granted"
            : "Denied";
        const timestamp = log.timestamp || "N/A";

        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${studentName}</td>
            <td>${studentId}</td>
            <td>${method}</td>
            <td>${status}</td>
            <td>${timestamp}</td>
        `;

        tableBody.appendChild(row);
    });
}