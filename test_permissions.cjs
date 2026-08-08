const fs = require('fs');

const tauriConf = JSON.parse(fs.readFileSync('src-tauri/tauri.conf.json', 'utf8'));
console.log('Capabilities in tauri.conf.json:', tauriConf?.app?.security?.capabilities);
