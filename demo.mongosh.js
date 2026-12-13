// Optional: run once in the new Atlas demo database using mongosh.
const demo = db.getSiblingDB("UniversityDB");
if (demo.students.findOne()) throw new Error("Students already exist. No changes made.");
const departments = ["CS", "SE", "IT", "AI", "BBA"];
const records = Array.from({ length: 1000 }, (_, index) => {
    const studentId = 1001 + index;
    return {
        _id: studentId,
        studentId,
        name: "Demo Student " + studentId,
        email: "student" + studentId + "@example.org",
        semester: 1 + index % 8,
        department: departments[index % departments.length],
        cgpa: (200 + index * 37 % 201) / 100
    };
});
demo.students.insertMany(records);
print("Demo students: " + demo.students.countDocuments({}));
