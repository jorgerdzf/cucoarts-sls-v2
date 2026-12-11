/* Solo servidor de desarrollo (npm start): imita la regla de CloudFront de producción
   (infra/cloudfront/viewer-request.js) para que /artistas abra el directorio y no el perfil base. */
module.exports = function (app) {
  app.use((req, res, next) => {
    const [path, query] = req.url.split('?');
    if (path === '/artistas' || path === '/artistas/') req.url = '/artistas/directorio/index.html' + (query ? '?' + query : '');
    next();
  });
};
