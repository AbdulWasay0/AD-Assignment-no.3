// URL parameters arrive as strings. MongoDB stores student IDs as numbers.
function validateId(req, res, next, value) {
    const id = Number(value);
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(id) || id < 1) {
        return res.status(400).json({ success: false, message: "Invalid student ID" });
    }
    req.studentId = id;
    next();
}

// POST requires an ID. PUT can use the URL ID but cannot change it.
function validateStudent(req, res, next) {
    const body = req.body || {};
    const { studentId = req.studentId, name, department, email, semester, cgpa } = body;

    function invalid(message) {
        return res.status(400).json({ success: false, message });
    }

    if (!Number.isSafeInteger(studentId) || studentId < 1) {
        return invalid("Student ID must be a positive integer");
    }
    if (req.studentId && studentId !== req.studentId) {
        return invalid("Student ID cannot be changed");
    }
    if (typeof name !== "string" || !name.trim()) return invalid("Name is required");
    if (typeof department !== "string" || !department.trim()) return invalid("Department is required");
    if (!Number.isInteger(semester) || semester < 1 || semester > 8) {
        return invalid("Semester must be an integer from 1 to 8");
    }
    if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        return invalid("Enter a valid email");
    }
    if (!Number.isFinite(cgpa) || cgpa < 0 || cgpa > 4) {
        return invalid("CGPA must be between 0 and 4");
    }

    // Pass only allowed fields to MongoDB.
    req.student = {
        studentId,
        name: name.trim(),
        department: department.trim().toUpperCase(),
        semester,
        email: email.trim(),
        cgpa
    };
    next();
}

module.exports = { validateId, validateStudent };
