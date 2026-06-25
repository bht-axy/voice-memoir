const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const rootDir = __dirname;
const wwwDir = path.join(rootDir, 'www');
const assets = [
  'index.html',
  'app.js',
  'api.js',
  'storage.js',
  'speech.js',
  'styles.css',
  'manifest.json',
  'sw.js'
];

// Ensure www directory exists
if (!fs.existsSync(wwwDir)) {
  fs.mkdirSync(wwwDir, { recursive: true });
}

// Copy assets to www
assets.forEach(file => {
  const src = path.join(rootDir, file);
  const dest = path.join(wwwDir, file);
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, dest);
    console.log('✓ copied', file);
  } else {
    console.warn('✗ missing', file);
  }
});

// Run cap sync
console.log('\nSyncing with Android project...');
try {
  execSync('npx cap sync android', { stdio: 'inherit', cwd: rootDir });
  console.log('\n✓ Sync finished. You can now open Android Studio with: npx cap open android');
} catch (e) {
  console.error('\n✗ Sync failed:', e.message);
  process.exit(1);
}
