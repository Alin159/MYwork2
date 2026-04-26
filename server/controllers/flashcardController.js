const Flashcard = require('../models/Flashcard');

// ── SM-2 Spaced Repetition Algorithm ─────────────────────────────────────────
// rating: 'easy' = 5, 'medium' = 3, 'hard' = 1
function sm2(card, rating) {
  const q = rating === 'easy' ? 5 : rating === 'medium' ? 3 : 1;
  let { easeFactor, interval, repetitions } = card;

  if (q >= 3) {
    if (repetitions === 0) interval = 1;
    else if (repetitions === 1) interval = 6;
    else interval = Math.round(interval * easeFactor);
    repetitions += 1;
  } else {
    repetitions = 0;
    interval = 1;
  }

  easeFactor = easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  if (easeFactor < 1.3) easeFactor = 1.3;

  const nextReview = new Date();
  nextReview.setDate(nextReview.getDate() + interval);

  return { easeFactor, interval, repetitions, nextReview };
}

// GET all flashcards (optionally filtered by category or mode)
const getFlashcards = async (req, res) => {
  try {
    const { category, mode, search } = req.query;
    const filter = { userId: req.user.id };

    if (category) filter.category = category;
    if (mode === 'due') filter.nextReview = { $lte: new Date() };
    if (mode === 'mistakes') filter.isMistake = true;
    if (search) {
      filter.$or = [
        { question: { $regex: search, $options: 'i' } },
        { answer: { $regex: search, $options: 'i' } },
        { category: { $regex: search, $options: 'i' } },
      ];
    }

    const flashcards = await Flashcard.find(filter).sort({ createdAt: -1 });
    res.json(flashcards);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET single flashcard by ID
const getFlashcard = async (req, res) => {
  try {
    const flashcard = await Flashcard.findOne({ _id: req.params.id, userId: req.user.id });
    if (!flashcard) return res.status(404).json({ message: 'Flashcard not found' });
    res.json(flashcard);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// CREATE a new flashcard
const createFlashcard = async (req, res) => {
  try {
    const { question, answer, category } = req.body;

    if (!question || !question.trim())
      return res.status(400).json({ message: 'Question is required' });
    if (!answer || !answer.trim())
      return res.status(400).json({ message: 'Answer is required' });

    const flashcard = await Flashcard.create({
      userId: req.user.id,
      question: question.trim(),
      answer: answer.trim(),
      category: category ? category.trim() : 'General',
    });

    res.status(201).json(flashcard);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// UPDATE an existing flashcard (content only)
const updateFlashcard = async (req, res) => {
  try {
    const { question, answer, category } = req.body;

    if (question !== undefined && !question.trim())
      return res.status(400).json({ message: 'Question cannot be empty' });
    if (answer !== undefined && !answer.trim())
      return res.status(400).json({ message: 'Answer cannot be empty' });

    const updates = {};
    if (question) updates.question = question.trim();
    if (answer) updates.answer = answer.trim();
    if (category !== undefined) updates.category = category.trim() || 'General';

    const flashcard = await Flashcard.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      updates,
      { new: true, runValidators: true }
    );
    if (!flashcard) return res.status(404).json({ message: 'Flashcard not found' });

    res.json(flashcard);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// DELETE a flashcard
const deleteFlashcard = async (req, res) => {
  try {
    const flashcard = await Flashcard.findOneAndDelete({ _id: req.params.id, userId: req.user.id });
    if (!flashcard) return res.status(404).json({ message: 'Flashcard not found' });
    res.json({ message: 'Flashcard deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// REVIEW a flashcard — apply SM-2, update stats, track mistakes
const reviewFlashcard = async (req, res) => {
  try {
    const { rating } = req.body;
    if (!['easy', 'medium', 'hard'].includes(rating))
      return res.status(400).json({ message: 'Rating must be easy, medium, or hard' });

    const flashcard = await Flashcard.findOne({ _id: req.params.id, userId: req.user.id });
    if (!flashcard) return res.status(404).json({ message: 'Flashcard not found' });

    const srUpdates = sm2(flashcard, rating);
    const isCorrect = rating !== 'hard';

    const updated = await Flashcard.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      {
        ...srUpdates,
        lastRating: rating,
        totalReviews: flashcard.totalReviews + 1,
        correctReviews: flashcard.correctReviews + (isCorrect ? 1 : 0),
        mistakeCount: isCorrect ? flashcard.mistakeCount : flashcard.mistakeCount + 1,
        isMistake: !isCorrect,
      },
      { new: true }
    );

    res.json(updated);
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// GET aggregated progress stats
const getStats = async (req, res) => {
  try {
    const all = await Flashcard.find({ userId: req.user.id });
    const total = all.length;
    const dueToday = all.filter((c) => new Date(c.nextReview) <= new Date()).length;
    const mistakes = all.filter((c) => c.isMistake).length;
    const totalReviews = all.reduce((s, c) => s + c.totalReviews, 0);
    const correctReviews = all.reduce((s, c) => s + c.correctReviews, 0);
    const accuracy = totalReviews > 0 ? Math.round((correctReviews / totalReviews) * 100) : 0;

    const categoryMap = {};
    all.forEach((c) => {
      const cat = c.category || 'General';
      if (!categoryMap[cat]) categoryMap[cat] = { total: 0, due: 0 };
      categoryMap[cat].total += 1;
      if (new Date(c.nextReview) <= new Date()) categoryMap[cat].due += 1;
    });

    res.json({ total, dueToday, mistakes, totalReviews, correctReviews, accuracy, categories: categoryMap });
  } catch (err) {
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

module.exports = {
  getFlashcards,
  getFlashcard,
  createFlashcard,
  updateFlashcard,
  deleteFlashcard,
  reviewFlashcard,
  getStats,
};
