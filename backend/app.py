import sqlite3
from pathlib import Path

from database import get_connection, create_tables
from flask import Flask, jsonify, request, render_template

BASE_DIR = Path(__file__).resolve().parent.parent

app = Flask(
    __name__,
    template_folder=str(BASE_DIR / "templates"),
    static_folder=str(BASE_DIR / "static")
)

create_tables()

@app.route("/students")
def students():
    return render_template("students.html")

@app.route("/")
@app.route("/dashboard")
def dashboard():
    return render_template("dashboard.html")

@app.route("/rooms")
def rooms():
    return render_template("rooms.html")


@app.route("/allocations")
def allocations():
    return render_template("allocations.html")


@app.route("/access-logs")
def access_logs():
    return render_template("access_logs.html")

@app.route("/api/students", methods=["GET"])
def get_all_students():
    conn = get_connection()
    cursor = conn.cursor()

    cursor.execute("SELECT * FROM students ORDER BY student_id")
    students = cursor.fetchall()

    conn.close()

    return jsonify([dict(student) for student in students]), 200

@app.route("/api/students/<student_id>", methods=["GET"])
def get_student(student_id):
    connection = get_connection()

    try:
        student = connection.execute(
            "SELECT * FROM students WHERE student_id = ?",
            (student_id,)
        ).fetchone()
    finally:
        connection.close()

    if student is None:
        return jsonify({
            "error": "Student not found"
        }), 404

    return jsonify(dict(student)), 200

@app.route("/api/access", methods=["POST"])
def check_access():
    data = request.get_json(silent=True) or {}
    student_id = data.get("student_id")

    if not student_id:
        return jsonify({
            "error": "student_id is required"
        }), 400

    connection = get_connection()

    try:
        student = connection.execute(
            "SELECT * FROM students WHERE student_id = ?",
            (student_id,)
        ).fetchone()

        # Unknown student: deny access
        if student is None:
            connection.execute("""
                INSERT INTO access_logs
                    (student_id, access_method, access_granted, reason)
                VALUES (?, ?, ?, ?)
            """, (None, "CARD", 0, "Student not found"))

            connection.commit()

            return jsonify({
                "student_id": student_id,
                "access": "DENIED",
                "reason": "Student not found"
            }), 404

        # Known student: check active status
        if student["is_active"] == 1:
            access_granted = 1
            reason = "Active student"
            access_status = "GRANTED"
        else:
            access_granted = 0
            reason = "Student is inactive"
            access_status = "DENIED"

        # Save the attempt
        connection.execute("""
            INSERT INTO access_logs
                (student_id, access_method, access_granted, reason)
            VALUES (?, ?, ?, ?)
        """, (student_id, "CARD", access_granted, reason))

        connection.commit()

        return jsonify({
            "student_id": student_id,
            "name": student["name"],
            "access": access_status,
            "reason": reason
        }), 200

    finally:
        connection.close()

@app.route("/api/access-logs", methods=["GET"])
def get_access_logs():
    connection = get_connection()

    try:
        logs = connection.execute("""
            SELECT
                access_logs.log_id,
                access_logs.student_id,
                students.name,
                access_logs.access_method,
                access_logs.access_granted,
                access_logs.reason,
                access_logs.timestamp
            FROM access_logs
            LEFT JOIN students
                ON access_logs.student_id = students.student_id
            ORDER BY access_logs.log_id DESC
        """).fetchall()

        return jsonify([dict(log) for log in logs]), 200

    finally:
        connection.close()
        

@app.route("/api/rooms", methods=["GET"])
def get_all_rooms():
    connection = get_connection()

    try:
        rooms = connection.execute(
            "SELECT * FROM rooms ORDER BY building, room_number"
        ).fetchall()

        return jsonify([dict(room) for room in rooms]), 200

    finally:
        connection.close()
        


@app.route("/api/rooms", methods=["POST"])
def add_room():
    data = request.get_json(silent=True)

    if not data:
        return jsonify({
            "error": "A JSON request body is required"
        }), 400

    required_fields = ["room_number", "building", "capacity"]

    for field in required_fields:
        if field not in data or data[field] in (None, ""):
            return jsonify({
                "error": f"{field} is required"
            }), 400

    room_number = str(data["room_number"]).strip()
    building = str(data["building"]).strip()

    if not room_number or not building:
        return jsonify({
            "error": "Room number and building cannot be empty"
        }), 400

    try:
        capacity = int(data["capacity"])
        occupied = int(data.get("occupied", 0))
    except (ValueError, TypeError):
        return jsonify({
            "error": "Capacity and occupied must be integers"
        }), 400

    if capacity <= 0:
        return jsonify({
            "error": "Capacity must be greater than 0"
        }), 400

    if occupied < 0 or occupied > capacity:
        return jsonify({
            "error": "Occupied count must be between 0 and capacity"
        }), 400

    connection = get_connection()

    try:
        connection.execute("""
            INSERT INTO rooms (
                room_number, building, capacity, occupied
            )
            VALUES (?, ?, ?, ?)
        """, (room_number, building, capacity, occupied))

        connection.commit()

        return jsonify({
            "message": "Room added successfully",
            "room_number": room_number
        }), 201

    except sqlite3.IntegrityError:
        return jsonify({
            "error": "This room already exists or contains invalid values"
        }), 409

    finally:
        connection.close()
        

@app.route("/api/rooms/<int:room_id>", methods=["PUT"])
def update_room(room_id):
    data = request.get_json(silent=True)

    if not data:
        return jsonify({
            "error": "A JSON request body is required"
        }), 400

    allowed_fields = {
        "room_number",
        "building",
        "capacity",
        "occupied"
    }

    if not set(data.keys()).issubset(allowed_fields):
        return jsonify({
            "error": "Request contains an unknown field"
        }), 400

    if not data:
        return jsonify({
            "error": "At least one field is required"
        }), 400

    connection = get_connection()

    try:
        room = connection.execute(
            "SELECT * FROM rooms WHERE room_id = ?",
            (room_id,)
        ).fetchone()

        if room is None:
            return jsonify({
                "error": "Room not found"
            }), 404

        room_number = data.get(
            "room_number", room["room_number"]
        )
        building = data.get(
            "building", room["building"]
        )

        room_number = str(room_number).strip()
        building = str(building).strip()

        if not room_number or not building:
            return jsonify({
                "error": "Room number and building cannot be empty"
            }), 400

        try:
            capacity = int(data.get("capacity", room["capacity"]))
            occupied = int(data.get("occupied", room["occupied"]))
        except (ValueError, TypeError):
            return jsonify({
                "error": "Capacity and occupied must be integers"
            }), 400

        if capacity <= 0:
            return jsonify({
                "error": "Capacity must be greater than 0"
            }), 400

        if occupied < 0 or occupied > capacity:
            return jsonify({
                "error": "Occupied count must be between 0 and capacity"
            }), 400

        connection.execute("""
            UPDATE rooms
            SET room_number = ?,
                building = ?,
                capacity = ?,
                occupied = ?
            WHERE room_id = ?
        """, (
            room_number,
            building,
            capacity,
            occupied,
            room_id
        ))

        connection.commit()

        updated_room = connection.execute(
            "SELECT * FROM rooms WHERE room_id = ?",
            (room_id,)
        ).fetchone()

        return jsonify(dict(updated_room)), 200

    except sqlite3.IntegrityError:
        return jsonify({
            "error": "Another room with this number already exists in this building"
        }), 409

    finally:
        connection.close()
        

@app.route("/api/rooms/<int:room_id>", methods=["DELETE"])
def delete_room(room_id):
    connection = get_connection()

    try:
        room = connection.execute(
            "SELECT * FROM rooms WHERE room_id = ?",
            (room_id,)
        ).fetchone()

        if room is None:
            return jsonify({
                "error": "Room not found"
            }), 404

        connection.execute(
            "DELETE FROM rooms WHERE room_id = ?",
            (room_id,)
        )

        connection.commit()

        return jsonify({
            "message": "Room deleted successfully",
            "room_id": room_id
        }), 200

    finally:
        connection.close()

        
@app.route("/api/students", methods=["POST"])
def register_student():
    data = request.get_json(silent=True)

    if not data:
        return jsonify({
            "error": "A JSON request body is required"
        }), 400

    required_fields = [
        "student_id",
        "name",
        "department",
        "year",
        "classroom"
    ]

    for field in required_fields:
        if field not in data or data[field] in (None, ""):
            return jsonify({
                "error": f"{field} is required"
            }), 400

    try:
        year = int(data["year"])
    except (ValueError, TypeError):
        return jsonify({
            "error": "year must be an integer"
        }), 400

    if year < 1:
        return jsonify({
            "error": "year must be greater than 0"
        }), 400

    connection = get_connection()

    try:
        connection.execute("""
            INSERT INTO students (
                student_id,
                name,
                department,
                year,
                classroom,
                is_active
            )
            VALUES (?, ?, ?, ?, ?, 1)
        """, (
            data["student_id"],
            data["name"],
            data["department"],
            year,
            data["classroom"]
        ))

        connection.commit()

        return jsonify({
            "message": "Student registered successfully",
            "student_id": data["student_id"]
        }), 201

    except sqlite3.IntegrityError:
        return jsonify({
            "error": "A student with this ID already exists"
        }), 409

    finally:
        connection.close()
        
@app.route("/api/students/<student_id>", methods=["PUT"])
def update_student(student_id):
    data = request.get_json(silent=True)

    if not data:
        return jsonify({
            "error": "A JSON request body is required"
        }), 400

    allowed_fields = {
        "name",
        "department",
        "year",
        "classroom",
        "is_active"
    }

    # Reject unknown fields
    if not set(data.keys()).issubset(allowed_fields):
        return jsonify({
            "error": "Request contains an unknown field"
        }), 400

    if not data:
        return jsonify({
            "error": "At least one field is required"
        }), 400

    # Validate year, if provided
    if "year" in data:
        try:
            data["year"] = int(data["year"])
        except (ValueError, TypeError):
            return jsonify({
                "error": "year must be an integer"
            }), 400

        if data["year"] < 1:
            return jsonify({
                "error": "year must be greater than 0"
            }), 400

    # Validate active status, if provided
    if "is_active" in data:
        if data["is_active"] not in (0, 1, True, False):
            return jsonify({
                "error": "is_active must be 0 or 1"
            }), 400

        data["is_active"] = int(data["is_active"])

    connection = get_connection()

    try:
        student = connection.execute(
            "SELECT * FROM students WHERE student_id = ?",
            (student_id,)
        ).fetchone()

        if student is None:
            return jsonify({
                "error": "Student not found"
            }), 404

        # Build the update using only allowed field names
        fields = list(data.keys())
        assignments = ", ".join(
            f"{field} = ?" for field in fields
        )
        values = [data[field] for field in fields]
        values.append(student_id)

        connection.execute(
            f"UPDATE students SET {assignments} WHERE student_id = ?",
            values
        )

        connection.commit()

        updated_student = connection.execute(
            "SELECT * FROM students WHERE student_id = ?",
            (student_id,)
        ).fetchone()

        return jsonify(dict(updated_student)), 200

    finally:
        connection.close()

if __name__ == "__main__":
    app.run(debug=True)