# Editor del catálogo (solo en local)

La web publicada no lleva el editor: ni botón, ni panel, ni contraseña.

1. En la raíz del repositorio: `python3 -m http.server 8971 --bind 127.0.0.1`
2. Abrir `http://localhost:8971/properties.html` y pulsar «Back Office» en el pie.
3. Editar y publicar desde la pestaña «Publicar», a una rama de revisión.

Lo carga `shell.js` únicamente cuando la dirección es `localhost` o `127.0.0.1`.
