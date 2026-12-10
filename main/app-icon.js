const { nativeImage } = require('electron');
const path = require('path');
const { PROJECT_ROOT } = require('./project-root');

function appIcon(size) {
  return nativeImage.createFromPath(path.join(PROJECT_ROOT, 'build', 'icon.png')).resize({ width: size, height: size, quality: 'best' });
}

module.exports = { appIcon };
