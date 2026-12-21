// Adds the two test Google accounts to a running Auth emulator.
// Run `npm run emulators` first, then `npm run seed:auth`, then `npm run export:auth` to save them.
const host = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '127.0.0.1:9099';
const project = 'demo-rotation';

const people = [
  { id: 'alex', name: 'Alex', email: 'alex@rotation.test' },
  { id: 'deandra', name: 'Deandra', email: 'deandra@rotation.test' }
];

const users = people.map((p) => ({
  localId: `test-${p.id}`,
  email: p.email,
  emailVerified: true,
  displayName: p.name,
  providerUserInfo: [{ providerId: 'google.com', rawId: `google-${p.id}`, email: p.email, displayName: p.name }]
}));

const res = await fetch(`http://${host}/identitytoolkit.googleapis.com/v1/projects/${project}/accounts:batchCreate`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
  body: JSON.stringify({ users })
});
const body = await res.json();
if (!res.ok || body.error?.length) {
  console.error('Seeding failed:', JSON.stringify(body));
  process.exit(1);
}
console.log(`Added ${people.map((p) => p.email).join(' and ')}`);
