const test = require("node:test");
const assert = require("node:assert/strict");
const { MongoClient } = require("mongodb");
const { once } = require("node:events");
const app = require("./server");

// Run against the local teaching cluster using a temporary HTTP port.
test("Student API lifecycle on the local sharded cluster", async (t) => {
    const client = new MongoClient("mongodb://127.0.0.1:27017", { serverSelectionTimeoutMS: 3000 });
    t.after(() => client.close());
    const database = client.db("UniversityDB");
    assert.equal((await database.command({ hello: 1 })).msg, "isdbgrid");
    app.locals.db = database;
    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => server.close());

    const base = "http://127.0.0.1:" + server.address().port + "/api/";
    async function request(method, path, expected, body) {
        const response = await fetch(base + path, {
            method,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        });
        assert.equal(response.status, expected, method + " " + path);
        return response.json();
    }

    const studentId = Date.now();
    const student = {
        studentId, name: "API check " + studentId, department: "CS",
        email: studentId + "@example.edu", semester: 6, cgpa: 3.5
    };
    const path = "students/" + studentId;
    const collection = database.collection("students");
    const before = await collection.countDocuments();
    await request("GET", "health", 200);
    await request("GET", "students/abc", 400);
    await request("GET", "students?page=0", 400);
    for (const change of [{semester: 9}, {cgpa: 5}, {email: "bad"}, {name: " "}]) {
        await request("POST", "students", 400, {...student, ...change});
    }

    try {
        await request("POST", "students", 201, student);
        await request("POST", "students", 409, student);
        const list = await request("GET", "students?department=CS&limit=1&search=" + studentId, 200);
        assert.equal(list.totalStudents, 1);
        assert.equal(list.students[0].studentId, studentId);
        await request("PUT", path, 400, {...student, studentId: 1});
        await request("PUT", path, 200, {...student, cgpa: 3.85});
        assert.equal((await request("GET", path, 200)).student.cgpa, 3.85);
        await request("DELETE", path, 200);
        await request("GET", path, 404);
    } finally {
        await collection.deleteOne({ _id: studentId, studentId, email: student.email });
    }
    assert.equal(await collection.countDocuments(), before);
    console.log("Student count before and after:", before);
});
