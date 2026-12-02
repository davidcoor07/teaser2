# Rumbo · Granada–Madrid

Web con mapa real que sigue la ruta Granada → Madrid (A-44 y A-4) y va mostrando puntos de interés de siete categorías: historia, gastronomía, datos curiosos, fauna y flora, geografía, sociología y leyendas urbanas.

Tiene dos modos:

- **Simulación**: un vehículo recorre la ruta a la velocidad que elijas (de ×1 a ×400). Sirve para demos y pruebas.
- **Mi ubicación**: usa el GPS del móvil. Si vas por la ruta, sigue tu avance por la carretera. Si te alejas más de 1,5 km, te avisa y muestra los puntos que tengas cerca.

Además:

- Lee las fichas en voz alta (narración automática opcional).
- Mantiene la pantalla encendida durante el viaje.
- Se puede instalar en el móvil como una app (PWA).
- Genera su propio código QR con la dirección donde la publiques.

## Estructura

```
index.html              Página principal
css/styles.css          Estilos (modo claro y oscuro)
js/config.js            Ajustes: origen, destino, mapas, motor de rutas, distancias de aviso
js/app.js               Lógica de la aplicación
data/pois.json          Los 40 puntos de interés (edítalos aquí)
data/ruta-respaldo.json Trazado aproximado por si falla el cálculo de ruta online
manifest.webmanifest    Datos para instalarla como app
sw.js                   Guarda la app para que abra sin cobertura
icons/                  Iconos de la app
```

## Probarla en tu ordenador

Necesita un servidor local, porque al abrir `index.html` con doble clic el navegador bloquea la carga de los datos. Desde la carpeta del proyecto:

```bash
python3 -m http.server 8000
```

Después abre http://localhost:8000. El GPS funciona en `localhost`, pero en el ordenador la ubicación será aproximada.

## Publicarla gratis (GitHub Pages)

1. Crea una cuenta en github.com y un repositorio nuevo, por ejemplo `rumbo`.
2. Sube todos los archivos de esta carpeta con «Add file → Upload files».
3. Ve a **Settings → Pages**. En «Source» elige la rama `main` y la carpeta `/ (root)`. Guarda.
4. En uno o dos minutos estará en `https://TU-USUARIO.github.io/rumbo/`.

GitHub Pages sirve la web con HTTPS, que es obligatorio para que el móvil permita usar el GPS.

Otras opciones igual de sencillas: **Netlify Drop** (arrastras la carpeta a app.netlify.com/drop) o **Cloudflare Pages**.

## El código QR

El botón de QR de la propia web genera el código con la dirección donde esté publicada, así que siempre apunta al sitio correcto. Para imprimirlo:

1. Abre la web publicada y pulsa el botón QR.
2. Haz una captura del código.

También puedes usar cualquier generador de QR con tu URL de GitHub Pages.

## Editar los puntos de interés

Cada punto de `data/pois.json` tiene esta forma:

```json
{
  "categoria": "historia",
  "titulo": "Batalla de Bailén",
  "lugar": "Bailén",
  "lat": 38.093,
  "lon": -3.776,
  "texto": "El 19 de julio de 1808..."
}
```

Valores válidos para `categoria`: `historia`, `gastronomia`, `curiosos`, `fauna`, `geografia`, `sociologia`, `leyendas`.

La app calcula sola en qué kilómetro de la ruta cae cada punto. Para sacar coordenadas, haz clic derecho sobre un lugar en Google Maps u OpenStreetMap y copia la latitud y la longitud.

Los textos actuales son un borrador. Conviene revisarlos, sobre todo los de leyendas y datos curiosos.

## Servicios externos y límites

| Pieza | Servicio actual | Antes de abrirla al público |
|---|---|---|
| Mapa | Teselas de OpenStreetMap (sin clave) | Solo para uso moderado según su política. Para mucho tráfico: MapTiler, Stadia Maps (con clave gratuita) o teselas propias. Se cambia en `tiles.url` de `js/config.js`. |
| Ruta | Servidor de demostración de OSRM | **No admite uso en producción.** Cambia `routingUrl` en `js/config.js` por OSRM propio, OpenRouteService o GraphHopper. Si el servicio falla, la app usa el trazado de respaldo. |
| Librerías | Leaflet y qrcode-generator desde cdnjs | Sin límites prácticos. |

La atribución «© OpenStreetMap» debe seguir visible en el mapa.

## Próximos pasos posibles

- **Cualquier destino**: buscador con Nominatim o Photon, ruta calculada al vuelo y puntos obtenidos de Wikipedia (búsqueda por coordenadas), OpenStreetMap (Overpass) e iNaturalist.
- **Más contenido**: una base de datos (por ejemplo, Supabase con PostGIS) y un pequeño panel para añadir y revisar puntos.
- **Narración mejorada**: voces sintéticas de mejor calidad y audios pregrabados.
