# FlashLearn — Flashcard Learning App

A single-page flashcard learning application built with **Node.js**, **Express**, **MongoDB**, and vanilla **HTML/CSS/JavaScript**.

---

## Problem

Studying is inefficient when notes are scattered. FlashLearn lets users create, organise, and review flashcards in a focused study mode — making memorisation faster and more structured.

---

## Tech Stack

| Layer      | Technology                          |
|------------|-------------------------------------|
| Frontend   | HTML5, CSS3, Vanilla JavaScript (SPA) |
| Styling    | Custom CSS with variables, flexbox, grid, CSS 3D transforms |
| Backend    | Node.js, Express.js                 |
| Database   | MongoDB (Mongoose ODM)              |
| Dev Tool   | Nodemon                             |

---

## Features

- **View all flashcards** — questions displayed in a responsive card grid  
- **Create flashcard** — modal form with question, answer, and category  
- **Edit flashcard** — update any card inline via modal  
- **Delete flashcard** — remove a card with confirmation  
- **Category system** — organise cards by topic; filter by category  
- **Study Mode** — randomised deck, click to flip (3D animation), card disappears after "Got It"  
- **Progress tracker** — progress bar shows how many cards reviewed  
- **Keyboard shortcuts** — Space (flip), Enter (Got It), R (Try Again)  
- **Responsive design** — works on desktop and mobile  
- **Toast notifications** — instant feedback on all actions  

---

## Folder Structure

```
webassignment/
├── client/                 # Frontend (SPA)
│   ├── index.html          # Single HTML entry point
│   ├── style.css           # All styles (variables, layout, animations)
│   └── app.js              # All client-side logic (API calls, rendering, events)
│
├── server/                 # Backend
│   ├── index.js            # Express app entry point
│   ├── .env                # Environment variables (PORT, MONGO_URI)
│   ├── seed.js             # Optional: seed database with sample data
│   ├── models/
│   │   └── Flashcard.js    # Mongoose schema (question, answer, category)
│   ├── controllers/
│   │   └── flashcardController.js  # CRUD logic
│   └── routes/
│       └── flashcardRoutes.js      # Express router (GET, POST, PUT, DELETE)
│
└── README.md
```

---

## Getting Started

### Prerequisites
- Node.js (v18+)  
- MongoDB running locally on port 27017

### Install & Run

```bash
cd server
npm install
npm run dev        # starts server with nodemon on http://localhost:5000
```

Open [http://localhost:5000](http://localhost:5000) in your browser.

### Optional: Seed Sample Data

```bash
cd server
node seed.js       # inserts 8 sample flashcards across 4 categories
```

---

## API Endpoints

| Method | Endpoint                  | Description           |
|--------|---------------------------|-----------------------|
| GET    | `/api/flashcards`         | Get all flashcards    |
| GET    | `/api/flashcards?category=X` | Filter by category |
| GET    | `/api/flashcards/:id`     | Get a single card     |
| POST   | `/api/flashcards`         | Create a new card     |
| PUT    | `/api/flashcards/:id`     | Update a card         |
| DELETE | `/api/flashcards/:id`     | Delete a card         |

---

## Challenges Overcome

1. **CSS 3D card flip with absolute positioning** — getting `backface-visibility` to work cross-browser required careful use of `transform-style: preserve-3d` and `-webkit-backface-visibility` on both faces.
2. **SPA routing without a framework** — managing multiple views (Manage / Study) as a single HTML page required a lightweight state machine toggling CSS classes and re-rendering DOM sections.
3. **Dynamic event delegation** — since card elements are re-rendered frequently, attaching click handlers to the parent grid (event delegation) avoids memory leaks from repeatedly adding/removing listeners.
4. **Study deck shuffle** — implementing a fair Fisher-Yates shuffle ensures cards appear in a truly random order each session.
5. **Input validation on both ends** — client-side validation gives instant feedback; server-side validation ensures data integrity even if the API is called directly.
