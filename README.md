# Out of Focus · cliente

Usá Node 24, `npm ci` y `npm start`. El servidor Angular redirige `/auth` y `/ws` al backend de Docker o a localhost en el puerto 3000. Se puede cambiar con `API_TARGET`. En producción, configurá el mismo proxy con soporte WebSocket y devolvé `index.html` para las rutas de Angular.

1. En [administración](http://localhost:4200/admin), iniciá sesión con Google, elegí rondas y categorías y creá una sala.
2. Abrí el enlace del código en la TV. El cine y el selector requieren WebGL 2.
3. Cada jugador abre la [entrada](http://localhost:4200/), escribe el código y elige apodo y personaje. El acceso se guarda en esa pestaña para poder reconectar.
4. Iniciá el juego desde administración cuando todos estén sentados. Para responder, mantené apretado el micrófono y soltá al terminar. Si se abre el permiso del navegador, aceptalo y volvé a presionar. La mano reserva un lugar en la cola.
5. El admin puede corregir puntos durante el turno y después de la revelación. Al terminar, el botón de finalizar borra la sala.

El navegador requiere un origen seguro para el micrófono. Para jugar desde celulares usá una URL HTTPS con certificado confiable y acceso al servidor. Localhost sirve para probar desde el mismo equipo. En desarrollo se puede usar `npm start -- --host 0.0.0.0 --ssl --ssl-cert ruta.crt --ssl-key ruta.key` con un certificado válido para el host de la red. Ajustá las URLs de OAuth y los orígenes del backend al entorno correspondiente.

Usá `npm run build` para producción y `npm test -- --watch=false` para las pruebas.
