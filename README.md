# Casa Limón

Guía de campo editorial del Caribe costarricense: rutas, oficios, cocina, presupuesto y notas ilustradas de Limón. Sitio de una página construido con Vite y JavaScript vanilla, sin frameworks de UI, con Lenis para el scroll suave en punteros finos y slot-text para las etiquetas que ruedan.

Todo el contenido, las marcas y el pixel art son originales. No hay afiliación con boat.dev ni con ninguna empresa de infraestructura en la nube.

## Comandos

```sh
npm install
npm run dev      # http://127.0.0.1:4173
npm run art      # regenera todo el pixel art y og.jpg
npm run icons    # regenera los iconos PNG de la PWA desde el favicon
npm run pixels   # repixeliza las fotos del directorio (4 fases animables por lugar)
npm run qa       # verifica assets, referencias locales y caracteres prohibidos
npm run build    # salida de producción en dist/ (incluye sw.js con la lista real de esa build)
npm run preview  # http://127.0.0.1:4174
```

`npm run art` y `npm run icons` requieren las dependencias instaladas (`sharp`).

## Estructura

- `index.html`: documento semántico completo, sprite SVG inline, metadatos SEO/OG/JSON-LD.
- `src/styles.css`: punto de entrada que importa los estilos de `src/styles/` (tokens, base, hero, features, demo, race, pricing, proof, CTA y footer, diálogo).
- `src/main.js`: punto de entrada que inicializa los módulos de `src/js/`.
- `public/assets/art/`: 45 PNG originales generados.
- `public/assets/directory/`: 27 fotos de hospedajes y lugares de comida, tomadas de los sitios oficiales de cada negocio y citadas en su ficha (`image.source`), más `pixel/` con la versión pixel art en 4 fases (88x66, y 176x132 en `pixel/2x/` para pantallas pequeñas) que se anima al hover; el directorio muestra la foto o el pixel art cuando existen.
- `public/assets/fonts/`: Bricolage Grotesque, Instrument Sans, IBM Plex Mono y Silkscreen (SIL Open Font License 1.1, textos en `docs/licenses/`).
- `public/manifest.webmanifest`, `public/icons/`: instalación como app (iconos generados con `npm run icons`).
- `public/404.html`, `public/robots.txt`, `public/sitemap.xml`: páginas y rastreo de producción.
- `scripts/`: generadores de arte (`pixel.mjs`, `generate-art.mjs`, `generate-extra.mjs`, `extra/`), iconos (`generate-icons.mjs`), plantilla del service worker (`sw-template.mjs`) y el chequeo `qa.mjs`.
- `docs/reference-spec.md`: contrato de fidelidad, decisiones de layout y comportamiento.

## Interacciones

Pestañas de notas y rutas con copiado, lago del puerto con lanchas y luces, fichas de oficios que cambian de estado, demo de tres pasos, carrera de trece paradas con pausa y scrub, punto de partida opcional en la carrera (texto o geolocalización, solo para estimar el traslado y marcar paradas cercanas), calculadora de viaje por días o por presupuesto, notas y marcas en un diálogo compartido, luces del muelle y reloj de Costa Rica.

Las etiquetas cortas que cambian usan slot-text: copiar, estado del demo, paso del demo y control de la carrera. Si el movimiento está reducido, el texto cambia sin rodar.

Las micro-interacciones se limitan a transform y opacity: iconos que se desplazan o giran al hover, feedback de copiado, cruce de flotas, entrada escalonada del menú, paneles y diálogo, y presión en botones. Los hovers con movimiento se activan solo en punteros finos.

Se respeta `prefers-reduced-motion`: Lenis no se inicializa, la carrera no se reproduce sola y las animaciones saltan al estado final. La navegación por teclado cubre pestañas, controles y diálogos.

## Sin señal y enlaces

El build escribe `dist/sw.js` con la lista exacta de ficheros de esa build: documento en español e inglés, fuentes, arte y assets con hash. Las visitas se piden primero a la red y caen a la copia guardada; el resto de assets se sirve desde caché mientras se refresca en segundo plano. El service worker solo se registra en producción sobre https (`src/js/pwa.js`); las peticiones de clima a otros orígenes pasan sin tocarse.

Las fotos del directorio se convierten a pixel art con `npm run pixels` (y `npm run pixels -- --scale=2` para la rejilla fina de móvil): 88x66 píxeles sobre la paleta de 59 colores del panorama costero, con dithering ordenado y 4 fases (reposo, deriva +1, reposo, deriva -1). El agua se desplaza una fila sí y otra no, las luces parpadean y los interiores sin movimiento reciben motas de polvo. Al pasar el puntero por la miniatura, `src/js/directory-photo.js` cicla las fases cada 420 ms; con movimiento reducido o sin hover se queda en la primera. Las fases son PNG normales: se pueden repintar a mano en cualquier editor de pixel art y el script solo las regenera.

La calculadora guarda el plan en la URL con `?plan=` (JSON en base64url, solo identificadores) y el botón "Copiar enlace" copia el plan visible. Los planes inválidos o incompletos se ignoran y la calculadora arranca con sus valores por defecto.

`public/404.html` es autónoma, con la misma tipografía y paleta, y responde a `prefers-color-scheme` y al tema guardado.

