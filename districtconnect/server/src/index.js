require('dotenv').config();

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is missing. Copy server/.env.example to server/.env and fill it in.');
  process.exit(1);
}

const app = require('./app');
const { connectDB } = require('./config/db');
const Project = require('./models/Project');

const PORT = process.env.PORT || 5000;

(async () => {
  try {
    await connectDB();
  } catch (err) {
    console.error('\nCould not connect to MongoDB.');
    console.error(`  ${err.message}`);
    console.error('  Check that MongoDB is running and MONGO_URI in server/.env is correct.');
    console.error('  Tip: set MONGO_URI=memory to run without installing MongoDB.\n');
    process.exit(1);
  }

  // Keep "delayed" status accurate as deadlines pass.
  const sweep = () => Project.sweepDelayed().catch((e) => console.error('Delay sweep failed:', e.message));
  await sweep();
  setInterval(sweep, 60 * 60 * 1000);

  app.listen(PORT, () => console.log(`DistrictConnect API running on http://localhost:${PORT}`));
})();
