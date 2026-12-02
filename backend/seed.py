
from database import get_connection


sample_students = [
    ("STU001", "Demo Student 1", "CSE", 2, "201", 1),
    ("STU002", "Demo Student 2", "CSE", 1, "301", 1),
    ("STU003", "Demo Student 3", "CSE", 3, "201", 1),
]


def seed_students():
    connection = get_connection()

    try:
        connection.executemany("""
            INSERT OR IGNORE INTO students (
                student_id,
                name,
                department,
                year,
                classroom,
                is_active
            )
            VALUES (?, ?, ?, ?, ?, ?)
        """, sample_students)

        connection.commit()
        print("Sample students added successfully.")

    finally:
        connection.close()
        
def update_students():
    connection = get_connection()

    try:
        connection.executemany("""
            UPDATE students
            SET name = ?,
                department = ?,
                year = ?,
                classroom = ?,
                is_active = ?
            WHERE student_id = ?
        """, [
            ("STU001", "Demo Student 1", "CSE", 2, "201", 1),
    	    ("STU002", "Demo Student 2", "CSE", 1, "301", 1),
    	    ("STU003", "Demo Student 3", "CSE", 3, "201", 1),
        ])

        connection.commit()
        print("Student records updated successfully.")

    finally:
        connection.close()


if __name__ == "__main__":
    update_students()
