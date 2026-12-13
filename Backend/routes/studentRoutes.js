const express = require("express");
const router = express.Router();
const controller = require("../controllers/studentController");
const { validateId, validateStudent } = require("../validation");

// server.js adds the /api/students prefix.
router.param("studentId", validateId);

router.get("/", controller.getAllStudents);
router.get("/:studentId", controller.getStudentById);
router.post("/", validateStudent, controller.createStudent);
router.put("/:studentId", validateStudent, controller.updateStudent);
router.delete("/:studentId", controller.deleteStudent);

module.exports = router;
