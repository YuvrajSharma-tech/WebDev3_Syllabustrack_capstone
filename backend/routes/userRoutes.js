const router = require('express').Router();
const { listTeachers } = require('../controllers/userController');
const { protect, authorize } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

router.get('/teachers', protect, authorize(ROLES.HOD), listTeachers);

module.exports = router;
