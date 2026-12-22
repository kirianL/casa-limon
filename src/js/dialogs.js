import { $, $$ } from "./helpers.js";
import { isEn, t } from "./i18n.js";
import { onIdle, preload } from "./media.js";
import { setScrollLocked } from "./scroll.js";

const mark = (image, title, note) => `
  <div class="manual-mark"><img src="/assets/art/${image}.png" alt="" width="64" height="64"><strong>${title}</strong></div>
  <p>${note}</p>`;

const DIALOGS = isEn
  ? {
      creditos: {
        title: "Credits and sources",
        body: `
      <p>Casa Limón is an original field guide to Costa Rica's Caribbean coast. This site reinterprets an editorial layout grammar without reusing proprietary copy, trademarks, custom fonts, or artwork from reference sites.</p>
      <p>It has no affiliation with boat.dev or any cloud infrastructure company. Every piece of pixel art was coded specifically for this edition.</p>
      <h3>Sources</h3>
      <p>Map routes and estimated travel times draw from open OpenStreetMap (ODbL) and Natural Earth cartography.</p>
      <p>Stay and food directories come from verifiable listings (Google Maps, ICT Caribbean Cultural Guide, Visit Costa Rica, CATCCAS, and official sites or menus). Live beach weather uses Open-Meteo Forecast and Marine models; climate windows cite IMN normals and SINAC sea turtle nesting seasons; bus fares come from ARESEP regulated tariffs for MEPE and Grupo Caribeños.</p>`,
      },
      aviso: {
        title: "Editorial notice",
        body: `
      <p>This is an illustrated editorial edition. Route times, pricing models, and service notes are planning references, not bookings or commercial guarantees.</p>
      <p>Respect protected parks, indigenous territories, and local communities. Ask before photographing people or stepping onto private trails.</p>
      <p>Verify road conditions and coastal weather before departing. Heavy rains can shift schedules along Route 32 and local bus lines.</p>`,
      },
      licencias: {
        title: "Licenses",
        body: `
      <h3>Typography</h3>
      <ul>
        <li>Bricolage Grotesque, SIL Open Font License 1.1.</li>
        <li>Instrument Sans, SIL Open Font License 1.1.</li>
        <li>IBM Plex Mono, SIL Open Font License 1.1.</li>
        <li>Pixelify Sans, SIL Open Font License 1.1.</li>
      </ul>
      <p>Full font licenses live inside <code>docs/licenses/</code> in the repository.</p>
      <h3>Art and cartography</h3>
      <p>All pixel art is original and generated specifically for Casa Limón. Zero third-party proprietary assets are reused.</p>
      <p>Caribbean corridor base geometry uses OpenStreetMap (ODbL) and Natural Earth open data.</p>`,
      },
      accesibilidad: {
        title: "Accessibility",
        body: `
      <p>Built with semantic HTML, visible focus outlines, live region announcements, and meaningful alt descriptions. All tabs, dialogs, and filters work via keyboard.</p>
      <p>Honors reduced motion preferences: the race, demo steps, pixel weather sprites, and harbor ripples pause or settle cleanly.</p>
      <p>Route visuals have direct text equivalents in the timetable and notebook.</p>`,
      },
      notas: {
        title: "Route notes",
        body: `
      <p>Race and field card times reflect averages from downtown Limón by bus or car. Route 36 links Limón southward to Cahuita along the coast; by bike, the coastal rail path runs up to Moín.</p>
      <p>During rainy surges, landslides, high swell, or altered bus departures can occur. Confirm times directly at the terminal before leaving.</p>`,
      },
      edicion: {
        title: "2026 Edition",
        body: `
      <p>Casa Limón, 2026 edition. An illustrated Costa Rican Caribbean field guide built from short notes, route maps, live surf checks, and real budget math.</p>
      <p>Content is informational and editorial; this site does not sell stays or tour bookings.</p>`,
      },
      "mark-01": {
        title: "Cahuita",
        body: mark("mark-01", "Cahuita", "The reef sets the rhythm: walk the park early, watch where you step, and let the tide time your return. Budget 40 minutes by MEPE bus from Limón."),
      },
      "mark-02": {
        title: "Puerto Viejo",
        body: mark("mark-02", "Puerto Viejo", "Bright morning sun, rental bikes, and music that warms up after dusk. Pack water, a light long-sleeve shirt for sunset, and extra hours for Punta Uva."),
      },
      "mark-03": {
        title: "Talamanca",
        body: mark("mark-03", "Talamanca", "Mountains rise sharply behind the coast and heirloom cacao travels down in woven baskets. Rivers and foothill trails are best walked with local guides and permission."),
      },
      "mark-04": {
        title: "Matina",
        body: mark("mark-04", "Matina", "Fine cacao grown across generations. History moves slower than tour buses here: listen first and buy directly from local growers."),
      },
      "mark-05": {
        title: "Tortuguero",
        body: mark("mark-05", "Tortuguero", "No road reaches the village: arrive by river launch and leave with the canal schedule. Give your notebook patient hours and quiet beaches during nesting season."),
      },
      "mark-06": {
        title: "Siquirres",
        body: mark("mark-06", "Siquirres", "Rail lines, old stations, and the river bridge where Route 32 meets the coastal plains. Worth a slow coffee stop beside the tracks."),
      },
      "mark-07": {
        title: "Moín",
        body: mark("mark-07", "Moín", "Gantry cranes, containers, and river launches moving before dawn. A working harbor, best watched cleanly from the canal pier."),
      },
      "mark-08": {
        title: "Bribri",
        body: mark("mark-08", "Bribri", "Bribri indigenous territory. Enter with respect and permission; food, cacao, and stories are shared, not staged. Spend locally with community hosts."),
      },
    }
  : {
  creditos: {
    title: "Créditos y fuentes",
    body: `
      <p>Casa Limón es una guía de campo original sobre el Caribe costarricense. Este sitio reinterpreta una gramática visual editorial de referencia sin copiar sus textos, marcas, tipografías propietarias ni imágenes.</p>
      <p>No tiene afiliación con boat.dev ni con ninguna empresa de infraestructura en la nube. Todo el pixel art fue generado para este proyecto.</p>
      <h3>Fuentes</h3>
      <p>Los tiempos y rutas del mapa usan cartografía abierta de OpenStreetMap (ODbL) y Natural Earth.</p>
      <p>Los directorios curados de hospedajes y cocina provienen de fichas verificables (Google Maps, Guía Turística Cultural de Caribe del ICT, Visit Costa Rica, CATCCAS y sitios o cartas oficiales). El calendario estacional cita normales del IMN y ventanas de anidación del SINAC; las tarifas de autobús provienen de regulaciones ARESEP para Autotransportes MEPE y Grupo Caribeños.</p>`,
  },
  aviso: {
    title: "Aviso editorial",
    body: `
      <p>Esta es una edición editorial e ilustrada. Los datos de rutas, precios y servicios son estimaciones para planear, no reservas ni asesoría de viaje.</p>
      <p>Respeta las áreas protegidas, los territorios indígenas y las comunidades que visitas. Pide permiso antes de fotografiar personas o entrar en senderos privados.</p>
      <p>Verifica el estado de carreteras y el clima antes de salir. En temporada de lluvias, los horarios cambian.</p>`,
  },
  licencias: {
    title: "Licencias",
    body: `
      <h3>Tipografías</h3>
      <ul>
        <li>Bricolage Grotesque, SIL Open Font License 1.1.</li>
        <li>Instrument Sans, SIL Open Font License 1.1.</li>
        <li>IBM Plex Mono, SIL Open Font License 1.1.</li>
        <li>Pixelify Sans, SIL Open Font License 1.1.</li>
      </ul>
      <p>Las licencias completas viven en <code>docs/licenses/</code> dentro del proyecto.</p>
      <h3>Arte y cartografía</h3>
      <p>Todo el pixel art es original y fue generado para Casa Limón. La interfaz no reutiliza assets propietarios de terceros.</p>
      <p>La cartografía base del corredor del Caribe usa datos abiertos de OpenStreetMap (ODbL) y Natural Earth.</p>`,
  },
  accesibilidad: {
    title: "Accesibilidad",
    body: `
      <p>El sitio usa HTML semántico, foco visible, botones con estado anunciado y textos alternativos donde aportan. Las pestañas y los controles se pueden usar con teclado.</p>
      <p>Se respeta la preferencia de movimiento reducido: la carrera, el demo y las animaciones del lago se detienen o saltan al estado final.</p>
      <p>Los gráficos del itinerario tienen equivalentes en texto. Si encuentras una barrera, anótala en tu cuaderno y compártela con quien mantiene esta edición.</p>`,
  },
  notas: {
    title: "Notas de ruta",
    body: `
      <p>Los tiempos de la carrera y de las fichas son promedios desde el muelle de Limón, en buseta o auto. La ruta 36 conecta Limón con Cahuita por la costa; en bicicleta, la ciclovía del tren llega a Moín.</p>
      <p>En temporada de lluvias puede haber derrumbes, marea alta y horarios distintos. Confirma con la terminal o con el conductor antes de salir.</p>`,
  },
  edicion: {
    title: "Edición 2026",
    body: `
      <p>Casa Limón, edición 2026. Una guía de campo del Caribe costarricense hecha de notas breves, mapas ilustrados y pequeños cálculos para planear.</p>
      <p>El contenido es demostrativo y editorial; no vende hospedajes ni servicios.</p>`,
  },
  "mark-01": {
    title: "Cahuita",
    body: mark("mark-01", "Cahuita", "El arrecife marca el paso: camina temprano, mira dónde pisas y deja que la marea decida la vuelta. Cuenta 40 minutos de buseta para no correr."),
  },
  "mark-02": {
    title: "Puerto Viejo",
    body: mark("mark-02", "Puerto Viejo", "Sol fuerte, bicicletas y música que empieza tarde. Guarda agua, una camisa de manga larga para el atardecer y espacio para la costa."),
  },
  "mark-03": {
    title: "Talamanca",
    body: mark("mark-03", "Talamanca", "La montaña sube en curva y el cacao llega en cestas. Ríos, luna y una red de caminos que conviene andar con permiso y con alguien que los conozca."),
  },
  "mark-04": {
    title: "Matina",
    body: mark("mark-04", "Matina", "Cacao fino por generaciones. La historia se muele más despacio que el turismo: escucha primero y compra a quien lo cultiva."),
  },
  "mark-05": {
    title: "Tortuguero",
    body: mark("mark-05", "Tortuguero", "No hay carretera: se llega en lancha y se sale cuando la marea quiere. El cuaderno pide horas de espera y un silencio largo para ver salir las tortugas."),
  },
  "mark-06": {
    title: "Siquirres",
    body: mark("mark-06", "Siquirres", "Rieles, tren viejo y el río juntando el Caribe. Es parada de paso, pero el andén merece una vuelta con el café en la mano."),
  },
  "mark-07": {
    title: "Moín",
    body: mark("mark-07", "Moín", "Grúas, contenedores y lanchas que van y vienen. El puerto no posa: trabaja. Míralo desde el muelle, no desde la vía."),
  },
  "mark-08": {
    title: "Bribri",
    body: mark("mark-08", "Bribri", "Territorio indígena Bribri. Se entra con respeto y permiso; los tambores y la cocina se comparten, no se capturan. Deja el dinero en manos locales."),
  },
};

if (!isEn) {
  DIALOGS.creditos.body = DIALOGS.creditos.body.replace(
    "las tarifas de autobús provienen",
    "el clima de playa en vivo usa Open-Meteo Forecast y Marine, y las tarifas de autobús provienen"
  );
}

export function initDialogs() {
  const dialog = $("#notes-dialog");
  if (!dialog) return;
  const title = $("#notes-title", dialog);
  const body = $("[data-dialog-body]", dialog);
  let opener = null;

  onIdle(() => {
    preload(Array.from({ length: 8 }, (_, i) => `/assets/art/mark-0${i + 1}.png`));
  });

  const open = (key, triggerEl = null) => {
    const entry = DIALOGS[key];
    if (!entry) return;
    if (triggerEl) opener = triggerEl;
    else if (document.activeElement instanceof HTMLElement) opener = document.activeElement;
    title.textContent = entry.title;
    body.innerHTML = entry.body;
    setScrollLocked(true);
    if (!dialog.open) dialog.showModal();
  };

  const openCustom = ({ title: heading, renderBody, triggerEl = null } = {}) => {
    if (typeof renderBody !== "function") return;
    if (triggerEl) opener = triggerEl;
    else if (document.activeElement instanceof HTMLElement) opener = document.activeElement;
    title.textContent = heading || t("Cuaderno", "Notebook");
    body.replaceChildren();
    renderBody(body);
    setScrollLocked(true);
    if (!dialog.open) dialog.showModal();
  };

  $$("[data-dialog]").forEach((button) => {
    button.addEventListener("click", () => {
      open(button.dataset.dialog, button);
    });
  });

  $$("[data-mark]").forEach((button) => {
    button.addEventListener("click", () => {
      open(button.dataset.mark, button);
    });
  });

  $("[data-close-dialog]", dialog)?.addEventListener("click", () => dialog.close());

  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const outside =
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom;
    if (outside) dialog.close();
  });

  const sheetMq = window.matchMedia("(max-width: 640px)");
  const resetSheetDrag = () => {
    delete dialog.dataset.swiping;
    dialog.style.transform = "";
    dialog.style.overflow = "";
    dialog.style.removeProperty("--sheet-backdrop");
  };

  let activeDrag = false;
  let swiping = false;
  let dragFromTitle = false;
  let dragId = -1;
  let startX = 0;
  let startY = 0;
  let lastY = 0;
  let prevY = 0;
  let prevTime = 0;
  let velocity = 0;
  let sheetHeight = 360;

  dialog.addEventListener("pointerdown", (event) => {
    if (!dialog.open || !sheetMq.matches) return;
    if (event.button !== 0 && event.pointerType === "mouse") return;
    if (event.target.closest("button, a, input, select, textarea")) return;
    activeDrag = true;
    swiping = false;
    dragFromTitle = Boolean(event.target.closest(".manual-title"));
    dragId = event.pointerId;
    startX = event.clientX;
    startY = event.clientY;
    lastY = startY;
    prevY = startY;
    prevTime = performance.now();
    velocity = 0;
  });

  dialog.addEventListener("pointermove", (event) => {
    if (!activeDrag || event.pointerId !== dragId) return;
    const dx = event.clientX - startX;
    const dy = event.clientY - startY;

    if (!swiping) {
      if (Math.abs(dx) > Math.abs(dy) + 4) {
        activeDrag = false;
        return;
      }
      if (Math.abs(dy) < 6) return;
      if (dy < 0 || (!dragFromTitle && dialog.scrollTop > 0)) {
        activeDrag = false;
        return;
      }
      swiping = true;
      sheetHeight = dialog.getBoundingClientRect().height || 360;
      dialog.dataset.swiping = "true";
      dialog.style.overflow = "hidden";
      dialog.setPointerCapture?.(dragId);
    }

    const offsetY = dy >= 0 ? dy : dy * 0.2;
    dialog.style.transform = `translate3d(0, ${offsetY.toFixed(1)}px, 0)`;
    const progress = Math.max(0, Math.min(1, 1 - Math.max(0, offsetY) / sheetHeight));
    dialog.style.setProperty("--sheet-backdrop", progress.toFixed(3));

    const now = performance.now();
    const dt = now - prevTime;
    if (dt >= 8) {
      velocity = ((event.clientY - prevY) / dt) * 1000;
      prevY = event.clientY;
      prevTime = now;
    }
    lastY = event.clientY;
  });

  const endSheetDrag = (event) => {
    if (!activeDrag || event.pointerId !== dragId) return;
    const wasSwiping = swiping;
    activeDrag = false;
    swiping = false;
    if (!wasSwiping) return;

    const dy = Math.max(0, lastY - startY);
    const shouldClose =
      event.type === "pointerup" &&
      (dy > Math.min(120, sheetHeight * 0.35) || velocity > 500);
    resetSheetDrag();
    if (shouldClose && dialog.open) {
      dialog.close();
    }
  };

  dialog.addEventListener("pointerup", endSheetDrag);
  dialog.addEventListener("pointercancel", endSheetDrag);

  dialog.addEventListener("close", () => {
    activeDrag = false;
    swiping = false;
    resetSheetDrag();
    setScrollLocked(false);
    opener?.focus();
  });

  return { open, openCustom };
}
