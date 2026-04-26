/**
 * seed.js — Populate the database with sample flashcards.
 * Auto-imported by index.js on first run.
 * Run manually to reset data:  node seed.js   (or: npm run seed)
 */
const sampleFlashcards = [
  {
    question: 'What is the difference between == and === in JavaScript?',
    answer:
      '== performs type coercion before comparing, while === checks both value and type strictly without coercion.',
    category: 'JavaScript',
  },
  {
    question: 'What is a closure in JavaScript?',
    answer:
      'A closure is a function that retains access to variables from its outer (enclosing) scope even after that scope has finished executing.',
    category: 'JavaScript',
  },
  {
    question: 'What does HTTP stand for?',
    answer: 'HyperText Transfer Protocol — the foundation of data communication on the web.',
    category: 'Web',
  },
  {
    question: 'What is the difference between GET and POST requests?',
    answer:
      'GET retrieves data and appends parameters to the URL. POST sends data in the request body and is used to submit or create data.',
    category: 'Web',
  },
  {
    question: 'What is MongoDB?',
    answer:
      'MongoDB is a NoSQL, document-oriented database that stores data in flexible, JSON-like BSON documents.',
    category: 'Database',
  },
  {
    question: 'What is a primary key?',
    answer:
      'A primary key is a unique identifier for a record in a database table. It must be unique and non-null.',
    category: 'Database',
  },
  {
    question: 'What is the CSS Box Model?',
    answer:
      'The CSS Box Model describes the rectangular boxes around HTML elements: content, padding, border, and margin — from inside out.',
    category: 'CSS',
  },
  {
    question: 'What is flexbox?',
    answer:
      'Flexbox (Flexible Box Layout) is a CSS layout model that arranges elements in a row or column, distributing space and aligning items efficiently.',
    category: 'CSS',
  },
];

module.exports = { sampleFlashcards };

// Run directly: node seed.js   (or: npm run seed)
if (require.main === module) {
  const mongoose  = require('mongoose');
  const dotenv    = require('dotenv');
  const Flashcard = require('./models/Flashcard');
  dotenv.config();

  const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/flashcards';

  mongoose.connect(MONGO_URI).then(async () => {
    console.log('Connected to', MONGO_URI);
    await Flashcard.deleteMany({});
    console.log('Cleared existing flashcards');
    const inserted = await Flashcard.insertMany(sampleFlashcards);
    console.log(`Inserted ${inserted.length} flashcards`);
    await mongoose.disconnect();
    console.log('Done! You can now start the server.');
    process.exit(0);
  }).catch((err) => {
    console.error('Seed failed:', err.message);
    process.exit(1);
  });
}
