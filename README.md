# Casa Limón

Guía de campo editorial del Caribe costarricense: rutas, oficios, cocina, presupuesto y notas ilustradas de Limón. Sitio de una página construido con Vite y JavaScript vanilla, sin frameworks de UI, con Lenis para el scroll suave en punteros finos y slot-text para las etiquetas que ruedan.

Todo el contenido, las marcas y el pixel art son originales. No hay afiliación con boat.dev ni con ninguna empresa de infraestructura en la nube.

## Comandos

```sh
npm install
npm run dev      # http://127.0.0.1:4173
npm run art      # regenera todo el pixel art y og.jpg
npm run qa       # verifica assets, referencias locales y caracteres prohibidos
npm run build    # salida de producción en dist/
npm run preview  # http://127.0.0.1:4174
```

`npm run art` requiere las dependencias instaladas (`sharp`).

## Estructura

- `index.html`: documento semántico completo, sprite SVG inline, metadatos SEO/OG/JSON-LD.
- `src/styles.css`: punto de entrada que importa los estilos de `src/styles/` (tokens, base, hero, features, demo, race, pricing, proof, CTA y footer, diálogo).
- `src/main.js`: punto de entrada que inicializa los módulos de `src/js/`.
- `public/assets/art/`: 45 PNG originales generados.
- `public/assets/fonts/`: Bricolage Grotesque, Instrument Sans, IBM Plex Mono y Silkscreen (SIL Open Font License 1.1, textos en `docs/licenses/`).
- `scripts/`: generadores de arte (`pixel.mjs`, `generate-art.mjs`, `generate-extra.mjs`, `extra/`) y el chequeo `qa.mjs`.
- `docs/reference-spec.md`: contrato de fidelidad, decisiones de layout y comportamiento.

## Interacciones

Pestañas de notas y rutas con copiado, lago del puerto con lanchas y luces, fichas de oficios que cambian de estado, demo de tres pasos, carrera de trece paradas con pausa y scrub, punto de partida opcional en la carrera (texto o geolocalización, solo para estimar el traslado y marcar paradas cercanas), calculadora de viaje por días o por presupuesto, notas y marcas en un diálogo compartido, luces del muelle y reloj de Costa Rica.

Las etiquetas cortas que cambian usan slot-text: copiar, estado del demo, paso del demo y control de la carrera. Si el movimiento está reducido, el texto cambia sin rodar.

Las micro-interacciones se limitan a transform y opacity: iconos que se desplazan o giran al hover, feedback de copiado, cruce de flotas, entrada escalonada del menú, paneles y diálogo, y presión en botones. Los hovers con movimiento se activan solo en punteros finos.

Se respeta `prefers-reduced-motion`: Lenis no se inicializa, la carrera no se reproduce sola y las animaciones saltan al estado final. La navegación por teclado cubre pestañas, controles y diálogos.
