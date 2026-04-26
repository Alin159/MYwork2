const mongoose = require('mongoose');

const flashcardSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required']
    },
    question: {
      type: String,
      required: [true, 'Question is required'],
      trim: true,
    },
    answer: {
      type: String,
      required: [true, 'Answer is required'],
      trim: true,
    },
    category: {
      type: String,
      default: 'General',
      trim: true,
    },

    // ── Spaced Repetition (SM-2 algorithm) ──────────────────
    easeFactor:  { type: Number, default: 2.5 },
    interval:    { type: Number, default: 1 },
    repetitions: { type: Number, default: 0 },
    nextReview:  { type: Date,   default: Date.now },
    lastRating:  { type: String, enum: ['easy', 'medium', 'hard', null], default: null },

    // ── Mistake tracking ────────────────────────────────────
    mistakeCount: { type: Number,  default: 0 },
    isMistake:    { type: Boolean, default: false },

    // ── Session stats ────────────────────────────────────────
    totalReviews:   { type: Number, default: 0 },
    correctReviews: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Flashcard', flashcardSchema);
