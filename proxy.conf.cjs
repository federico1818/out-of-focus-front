const target =
    process.env.API_TARGET ||
    (require('node:fs').existsSync('/.dockerenv') ? 'http://back:3000' : 'http://localhost:3000')
module.exports = {
    '/auth/**': { target },
    '/ws/**': { target, ws: true },
}
