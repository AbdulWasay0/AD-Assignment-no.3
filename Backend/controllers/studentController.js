// ==========================================
// API 2 - Get All Students
// ==========================================

async function getAllStudents(req, res, next) {

    try {

        // Access MongoDB database
        const database = req.app.locals.db;

        const collection = database.collection("students");


        // 1. Get search and filter parameters
        const search = req.query.search || "";
        const department = req.query.department || "";


        // 2. Get pagination parameters
        const page = Number(req.query.page ?? 1);
        const limit = Number(req.query.limit ?? 10);


        // 3. Validate pagination
        if (
            !Number.isSafeInteger(page) ||
            !Number.isInteger(limit) ||
            page < 1 ||
            limit < 1 ||
            limit > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid page or limit"
            });
        }


        // 4. Create MongoDB filter
        const filter = {};


        // Search student by name
        if (search) {

            if (typeof search !== "string" || search.length > 100) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid search"
                });
            }

            const safeSearch = search.replace(
                /[.*+?^${}()|[\]\\]/g, "\\$&"
            );

            filter.name = {
                $regex: safeSearch,
                $options: "i"
            };
        }


        // Filter students by department
        if (department) {

            if (typeof department !== "string") {
                return res.status(400).json({
                    success: false,
                    message: "Invalid department"
                });
            }

            filter.department = department.toUpperCase();
        }


        // 5. Calculate records to skip
        const skip = (page - 1) * limit;


        if (!Number.isSafeInteger(skip)) {
            return res.status(400).json({ success: false, message: "Page is too large" });
        }

        // 6. Count matching students
        const totalStudents = await collection.countDocuments(filter);


        // 7. Fetch student records
        const students = await collection
            .find(filter)
            .sort({ studentId: 1 })
            .skip(skip)
            .limit(limit)
            .toArray();


        // 8. Send successful response
        res.status(200).json({
            success: true,
            totalStudents: totalStudents,
            currentPage: page,
            totalPages: Math.ceil(totalStudents / limit),
            studentsPerPage: limit,
            students: students
        });

    } catch (error) {

        next(error);

    }
}


// All single-record routes use the numeric ID checked by the router.
function students(req) {
    return req.app.locals.db.collection("students");
}

function notFound(res) {
    return res.status(404).json({ success: false, message: "Student not found" });
}

// API 3 - Find one student by shard key.
async function getStudentById(req, res) {
    const student = await students(req).findOne({ studentId: req.studentId });
    if (!student) return notFound(res);

    res.json({ success: true, student });
}

// API 4 - Equal student IDs reach the same shard. Its _id index rejects duplicates.
async function createStudent(req, res) {
    const student = req.student;
    const collection = students(req);

    // Also catch older records entered manually with a different _id.
    if (await collection.findOne({ studentId: student.studentId })) {
        return res.status(409).json({ success: false, message: "Student ID already exists" });
    }

    await collection.insertOne({ _id: student.studentId, ...student });
    res.status(201).json({ success: true, student });
}

// API 5 - Change editable fields only. The URL identifies the student.
async function updateStudent(req, res) {
    const { studentId, ...fields } = req.student;
    const result = await students(req).updateOne({ studentId }, { $set: fields });
    if (!result.matchedCount) return notFound(res);

    res.json({ success: true, student: req.student });
}

// API 6 - Remove exactly one record.
async function deleteStudent(req, res) {
    const result = await students(req).deleteOne({ studentId: req.studentId });
    if (!result.deletedCount) return notFound(res);

    res.json({ success: true, message: "Student deleted" });
}

module.exports = {
    getAllStudents,
    getStudentById,
    createStudent,
    updateStudent,
    deleteStudent
};
