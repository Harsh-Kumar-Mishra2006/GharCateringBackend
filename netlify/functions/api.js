const serverless = require('serverless-http');
const app = require('../../server'); // Points to your server.js

module.exports.handler = serverless(app);