const { app } = require('electron');
const path = require('path');

const userDataPath = (fileName) => path.join(app.getPath('userData'), fileName);

module.exports = { userDataPath };
