// Настройките са в app.json. Тук се добавя само файлът от Firebase, ако го има: той не е в репото.
const { existsSync } = require('node:fs');
const FAYL = './google-services.json';

module.exports = ({ config }) => ({ ...config, android: { ...config.android, ...(existsSync(`${__dirname}/${FAYL}`) && { googleServicesFile: FAYL }) } });
