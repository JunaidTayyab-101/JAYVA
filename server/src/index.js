require('dotenv').config();
const app = require('./app');

const port = process.env.PORT || 4000;
app.listen(port, () => {
  console.log(`JAYVA API listening on http://localhost:${port} (mode: ${process.env.SUPABASE_URL ? 'supabase' : 'demo'})`);
});
