const router = require('express').Router();
const subjects = require('../controllers/subjectController');
const topics = require('../controllers/topicController');
const { protect, authorize } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

const { HOD } = ROLES;

router.use(protect);

router.get('/', subjects.listSubjects);
router.post('/', authorize(HOD), subjects.createSubject);

router.get('/:id', subjects.getSubject);
router.put('/:id', authorize(HOD), subjects.updateSubject);
router.delete('/:id', authorize(HOD), subjects.deleteSubject);

router.post('/:id/units', authorize(HOD), subjects.addUnit);
router.put('/:id/units/:unitId', authorize(HOD), subjects.renameUnit);
router.delete('/:id/units/:unitId', authorize(HOD), subjects.deleteUnit);

router.post('/:id/topics', authorize(HOD), topics.addTopic);

module.exports = router;
