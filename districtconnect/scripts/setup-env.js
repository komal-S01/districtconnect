/**
 * Creates server/.env from server/.env.example with a random JWT secret.
 *   node scripts/setup-env.js          -> uses local MongoDB
 *   node scripts/setup-env.js --demo   -> uses a temporary in-memory database
 * Works the same on Windows, macOS and Linux.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const example = path.join(__dirname, '..', 'server', '.env.example');
const target = path.join(__dirname, '..', 'server', '.env');
const demo = process.argv.includes('--demo');

let env = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : fs.readFileSync(example, 'utf8');
const created = !fs.existsSync(target);

if (/JWT_SECRET=change-this/.test(env)) env = env.replace(/JWT_SECRET=.*/, `JWT_SECRET=${crypto.randomBytes(48).toString('hex')}`);
if (demo) env = env.replace(/^MONGO_URI=.*$/m, 'MONGO_URI=memory');

fs.writeFileSync(target, env);
console.log(`\n${created ? 'Created' : 'Updated'} server/.env`);
console.log(demo ? 'Database: in-memory demo (sample data loads automatically on start).' : `Database: ${env.match(/^MONGO_URI=(.*)$/m)[1]}`);
console.log('Next: npm run dev\n');
