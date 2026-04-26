const http = require('http');

function req(method, path, body) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const opts = {
      hostname: 'localhost',
      port: 3000,
      path,
      method,
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': data ? Buffer.byteLength(data) : 0,
      },
    };
    const r = http.request(opts, (res) => {
      let d = '';
      res.on('data', (chunk) => (d += chunk));
      res.on('end', () => resolve(JSON.parse(d)));
    });
    r.on('error', reject);
    if (data) r.write(data);
    r.end();
  });
}

(async () => {
  let pass = 0;
  let fail = 0;

  function check(label, condition) {
    if (condition) {
      console.log(`  PASS  ${label}`);
      pass++;
    } else {
      console.log(`  FAIL  ${label}`);
      fail++;
    }
  }

  console.log('\n--- CRUD Test Suite ---\n');

  // CREATE
  const card = await req('POST', '/api/flashcards', {
    question: 'What is a closure?',
    answer: 'A function retaining its outer scope.',
    category: 'JavaScript',
  });
  check('CREATE returns _id', !!card._id);
  check('CREATE stores question', card.question === 'What is a closure?');
  check('CREATE stores category', card.category === 'JavaScript');

  // READ ALL
  const all = await req('GET', '/api/flashcards');
  check('READ ALL returns array', Array.isArray(all));
  check('READ ALL contains created card', all.some((c) => c._id === card._id));

  // READ ONE
  const one = await req('GET', `/api/flashcards/${card._id}`);
  check('READ ONE returns correct card', one._id === card._id);

  // UPDATE
  const updated = await req('PUT', `/api/flashcards/${card._id}`, {
    question: 'What is a JS closure?',
    answer: 'A function retaining outer scope variables.',
    category: 'JavaScript',
  });
  check('UPDATE returns updated question', updated.question === 'What is a JS closure?');

  // FILTER by category
  const filtered = await req('GET', '/api/flashcards?category=JavaScript');
  check('FILTER by category works', Array.isArray(filtered) && filtered.length >= 1);

  // VALIDATION — missing question
  const bad = await req('POST', '/api/flashcards', { answer: 'No question provided', category: 'Test' });
  check('VALIDATION rejects missing question', bad.message && bad.message.includes('required'));

  // DELETE
  const del = await req('DELETE', `/api/flashcards/${card._id}`);
  check('DELETE returns success message', del.message && del.message.includes('deleted'));

  // VERIFY DELETED
  const remaining = await req('GET', '/api/flashcards');
  check('VERIFY card is gone after delete', !remaining.some((c) => c._id === card._id));

  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail === 0) console.log('All tests passed! ✓\n');
  process.exit(fail > 0 ? 1 : 0);
})();
