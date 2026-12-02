const API_URL = "http://127.0.0.1:5000/api/students";

let students = [];

const studentTableBody = document.getElementById("studentTableBody");
const studentForm = document.getElementById("studentForm");
const studentModal = document.getElementById("studentModal");
const searchStudent = document.getElementById("searchStudent");

const studentIdInput = document.getElementById("studentId");
const studentNameInput = document.getElementById("studentName");
const studentDepartmentInput = document.getElementById("studentDepartment");
const studentYearInput = document.getElementById("studentYear");
const studentClassroomInput = document.getElementById("studentClassroom");

// Load students from Flask
async function loadStudents() {
    try {
        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error("Could not load students.");
        }

        students = await response.json();
        renderCurrentStudents();

    } catch (error) {
        console.error(error);
        alert("Unable to load students. Make sure the Flask backend is running.");
    }
}

// Display students
function displayStudents(studentList) {
    studentTableBody.replaceChildren();

    document.getElementById("emptyMessage").style.display =
        studentList.length === 0 ? "block" : "none";

    studentList.forEach(student => {
        const row = document.createElement("tr");

        const values = [
            student.student_id,
            student.name,
            student.department,
            student.year,
            student.classroom
        ];

        values.forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        // Status
        const statusCell = document.createElement("td");
        const statusBadge = document.createElement("span");

        const isActive = student.is_active === 1;

        statusBadge.className = `student-status ${isActive ? "active" : "inactive"}`;
        statusBadge.textContent = isActive ? "Active" : "Inactive";

        statusCell.appendChild(statusBadge);
        row.appendChild(statusCell);

        // Actions
        const actionCell = document.createElement("td");

        const editButton = document.createElement("button");
        editButton.className = "action-btn edit-btn";
        editButton.textContent = "Edit";

        editButton.addEventListener("click", () => {
            editStudent(student.student_id);
        });

        const statusButton = document.createElement("button");
        statusButton.className = "action-btn delete-btn";
        statusButton.textContent = isActive ? "Deactivate" : "Reactivate";

        statusButton.addEventListener("click", () => {
            changeStudentStatus(student.student_id, isActive);
        });

        actionCell.append(editButton, statusButton);
        row.appendChild(actionCell);

        studentTableBody.appendChild(row);
    });

    updateStatistics();
}

// Update statistics
function updateStatistics() {
    const active = students.filter(
        student => student.is_active === 1
    ).length;

    const inactive = students.length - active;

    document.getElementById("totalCount").textContent = students.length;
    document.getElementById("activeCount").textContent = active;
    document.getElementById("inactiveCount").textContent = inactive;
}

// Open modal
document.getElementById("openModal").addEventListener("click", () => {
    studentForm.reset();
    studentIdInput.disabled = false;
    studentModal.style.display = "flex";
});

// Close modal
document.getElementById("closeModal").addEventListener("click", () => {
    studentModal.style.display = "none";
});

// Register student
studentForm.addEventListener("submit", async event => {
    event.preventDefault();

    const student = {
        student_id: studentIdInput.value.trim(),
        name: studentNameInput.value.trim(),
        department: studentDepartmentInput.value.trim(),
        year: Number(studentYearInput.value),
        classroom: studentClassroomInput.value.trim()
    };

    if (
        !student.student_id ||
        !student.name ||
        !student.department ||
        !student.year ||
        !student.classroom
    ) {
        alert("Please fill in all fields.");
        return;
    }

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(student)
        });

        const result = await response.json();

        if (!response.ok) {
            alert(result.error || "Could not register student.");
            return;
        }

        studentForm.reset();
        studentModal.style.display = "none";

        await loadStudents();
        alert("Student registered successfully.");

    } catch (error) {
        console.error(error);
        alert("Unable to connect to the Flask backend.");
    }
});

// Search students
searchStudent.addEventListener("input", renderCurrentStudents);

// Edit student details
async function editStudent(studentId) {
    const student = students.find(
        item => item.student_id === studentId
    );

    if (!student) return;

    const newName = prompt("Enter student name:", student.name);
    if (newName === null) return;

    const newDepartment = prompt("Enter department:", student.department);
    if (newDepartment === null) return;

    const newYear = prompt("Enter year (1-4):", student.year);
    if (newYear === null) return;

    const newClassroom = prompt("Enter classroom:", student.classroom);
    if (newClassroom === null) return;

    const year = Number(newYear);

    if (
        !newName.trim() ||
        !newDepartment.trim() ||
        !newClassroom.trim() ||
        !Number.isInteger(year) ||
        year < 1 ||
        year > 4
    ) {
        alert("Please enter valid student details.");
        return;
    }

    try {
        const response = await fetch(`${API_URL}/${studentId}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                name: newName.trim(),
                department: newDepartment.trim(),
                year,
                classroom: newClassroom.trim()
            })
        });

        const result = await response.json();

        if (!response.ok) {
            alert(result.error || "Could not update student.");
            return;
        }

        await loadStudents();
        alert("Student updated successfully.");

    } catch (error) {
        console.error(error);
        alert("Unable to connect to the Flask backend.");
    }
}

// Deactivate or reactivate student
async function changeStudentStatus(studentId, currentlyActive) {
    const action = currentlyActive ? "deactivate" : "reactivate";

    const confirmed = confirm(
        `Are you sure you want to ${action} this student?`
    );

    if (!confirmed) return;

    try {
        const response = await fetch(`${API_URL}/${studentId}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                is_active: currentlyActive ? 0 : 1
            })
        });

        const result = await response.json();

        if (!response.ok) {
            alert(result.error || `Could not ${action} student.`);
            return;
        }

        await loadStudents();

    } catch (error) {
        console.error(error);
        alert("Unable to connect to the Flask backend.");
    }
}

// Render search results
function renderCurrentStudents() {
    const query = searchStudent.value.toLowerCase().trim();

    const filteredStudents = students.filter(student =>
        student.name.toLowerCase().includes(query) ||
        student.student_id.toLowerCase().includes(query)
    );

    displayStudents(filteredStudents);
}

// Initial load
loadStudents();