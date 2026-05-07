// This module is intentionally minimal because DB is initialized in main.js
// Kept for future extraction and tests.
const path = require('path');
const fs = require('fs');

function getUserDataPath(app) {
  return app.getPath('userData');
}

module.exports = { getUserDataPath };
