# 💪 Atlas Muscular

Explorador web de ejercicios de gimnasio. Busca entre **1.324 ejercicios** y filtra por grupo muscular, equipo y músculo objetivo. Cada ejercicio incluye imagen, GIF animado, músculos secundarios e instrucciones paso a paso en varios idiomas.

Es una aplicación estática: HTML, CSS y JavaScript sin dependencias ni servidor.

## Características

- **Búsqueda** por nombre de ejercicio.
- **Filtros** por grupo muscular (10), equipo (28) y músculo objetivo (19).
- **Ficha de detalle** con GIF, músculos secundarios e instrucciones paso a paso.
- **Instrucciones en 9 idiomas**: español, inglés, italiano, turco, ruso, chino, hindi, polaco y coreano.
- **Favoritos** guardados en el navegador (`localStorage`).
- **Compartir** un ejercicio.
- **Tema claro y oscuro**, que respeta la preferencia del sistema.
- **Instalable en el móvil** (manifest y banner de instalación) y adaptado a pantallas pequeñas.

## Uso

Al usar `fetch` para cargar `data/exercises.json`, necesita servirse por HTTP (abrir `index.html` con doble clic puede no funcionar). Con Python:

```bash
python3 -m http.server 8000
```

y abre <http://localhost:8000>.

También puedes publicarlo con **GitHub Pages**: *Settings → Pages → Deploy from a branch →* rama `main`, carpeta `/ (root)`. Las rutas son relativas, así que funciona en una subcarpeta (`usuario.github.io/atlas-muscular`).

## Estructura

```
atlas-muscular/
├── index.html        # página principal
├── manifest.json     # metadatos para instalar la app
├── css/app.css       # estilos
├── js/app.js         # búsqueda, filtros, favoritos, tema, detalle
├── data/
│   ├── exercises.json          # datos de los 1.324 ejercicios
│   └── exercises.schema.json   # esquema JSON de los datos
├── images/           # imagen estática de cada ejercicio (.jpg)
├── videos/           # GIF animado de cada ejercicio (.gif)
└── icons/            # iconos de la app
```

## Datos y créditos

Los ejercicios proceden del dataset [exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset). Las imágenes y GIF llevan la atribución **© Gym visual** (<https://gymvisual.com/>), que figura en el campo `attribution` de cada ejercicio.

> ⚠️ **Nota sobre derechos:** las imágenes y los GIF pertenecen a sus autores y no se distribuyen bajo una licencia abierta incluida en este repositorio. Este proyecto se mantiene para uso personal y educativo. Si quieres reutilizar o redistribuir el contenido multimedia, consulta antes las condiciones de Gym visual.

## Licencia

El código de la aplicación (`index.html`, `css/`, `js/`) está pensado para uso libre. Añade un archivo `LICENSE` (por ejemplo MIT) para indicarlo; la licencia **no cubre** los datos ni el contenido multimedia mencionados arriba.
