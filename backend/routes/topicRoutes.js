const router = require('express').Router();
const topics = require('../controllers/topicController');
const { protect, authorize } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

const { STUDENT, TEACHER, HOD } = ROLES;

router.use(protect);

router.put('/:id', authorize(HOD), topics.updateTopic);
router.delete('/:id', authorize(HOD), topics.deleteTopic);

router.patch('/:id/cover', authorize(TEACHER, HOD), topics.coverTopic);
router.patch('/:id/uncover', authorize(TEACHER, HOD), topics.uncoverTopic);
router.patch('/:id/revise', authorize(STUDENT), topics.reviseTopic);

module.exports = router;
