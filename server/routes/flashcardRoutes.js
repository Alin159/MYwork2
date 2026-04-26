const express = require('express');
const router = express.Router();
const {
  getFlashcards,
  getFlashcard,
  createFlashcard,
  updateFlashcard,
  deleteFlashcard,
  reviewFlashcard,
  getStats,
} = require('../controllers/flashcardController');

router.get('/stats', getStats);              // GET stats summary
router.get('/', getFlashcards);             // READ all (supports ?mode=due|mistakes&category=X)
router.get('/:id', getFlashcard);           // READ one
router.post('/', createFlashcard);          // CREATE
router.put('/:id', updateFlashcard);        // UPDATE content
router.patch('/:id/review', reviewFlashcard); // REVIEW with rating
router.delete('/:id', deleteFlashcard);     // DELETE

module.exports = router;
