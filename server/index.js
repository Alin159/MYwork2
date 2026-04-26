const express  = require('express');
const mongoose = require('mongoose');
const cors     = require('cors');
const dotenv   = require('dotenv');
const path     = require('path');

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// Serve static client files
app.use(express.static(path.join(__dirname, '../client')));

// API routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/flashcards', require('./routes/flashcardRoutes'));

// Catch-all: return index.html for SPA navigation
app.get('/{*path}', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/index.html'));
});

const PORT      = process.env.PORT      || 3000;
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/flashcards";
async function start() {
  await mongoose.connect(MONGO_URI);
  console.log('Connected to MongoDB at', MONGO_URI);

  // Auto-seed sample data on first run
  const Flashcard = require('./models/Flashcard');
  const count = await Flashcard.countDocuments();
  if (count === 0) {
    const { sampleFlashcards } = require('./seed');
    await Flashcard.insertMany(sampleFlashcards);
    console.log(`Seeded ${sampleFlashcards.length} sample flashcards`);
  }

  app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});

