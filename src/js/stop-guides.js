/* Field cards for the thirteen Caribbean stops shown in the race panel. */
import { t } from "./i18n.js";

export const STOP_GUIDES = {
  limon: {
    do: t(
      "Camina el malecón y el Parque Vargas, asómate al edificio de Correos y come en el mercado central.",
      "Walk the seawall and Parque Vargas, peek at the Post Office building, and eat at the central market."
    ),
    when: t(
      "De día y temprano: el puerto madruga y el calor aprieta después del mediodía.",
      "Daytime, early: the harbor wakes before dawn and the heat builds after noon."
    ),
    watch: t(
      "Como en cualquier centro de ciudad, quédate en calles iluminadas y no andes de noche con objetos a la vista.",
      "As in any city center, stick to lit streets and don't walk at night with valuables in sight."
    ),
  },
  isla_uvita: {
    do: t(
      "Cruza en lancha desde el muelle y camina la isla donde Colón fondeó en 1502.",
      "Take a boat from the pier and walk the island where Columbus anchored in 1502."
    ),
    when: t(
      "Con mar calmada y luz de mañana; la travesía es corta pero depende del oleaje.",
      "When the sea is calm, in morning light; the crossing is short but depends on the swell."
    ),
    watch: t(
      "Cierra el regreso con el lanchero antes de subir: en la isla no hay servicios.",
      "Agree on the return with the boatman before boarding: there are no services on the island."
    ),
  },
  cahuita: {
    do: t(
      "Entra al Parque Nacional por Playa Blanca y camina hacia Puerto Vargas; el arrecife invita al snorkel.",
      "Enter the national park at Playa Blanca and walk toward Puerto Vargas; the reef invites snorkeling."
    ),
    when: t(
      "Temprano, 7 a 9, para ver fauna con menos calor; feb-mar y sep-oct son las ventanas con menos lluvia.",
      "Early, 7 to 9, for wildlife with less heat; Feb-Mar and Sep-Oct are the driest windows."
    ),
    watch: t(
      "Consulta marea y horario del SINAC: la costa se incomoda con marea alta y hay pocas fuentes de agua.",
      "Check the tide and SINAC hours: the coast gets rough at high tide and there are few water sources."
    ),
  },
  puerto_vargas: {
    do: t(
      "Sendero plano entre manglar y playa, bueno para monos, perezosos y aves.",
      "A flat trail between mangrove and beach, good for monkeys, sloths, and birds."
    ),
    when: t(
      "A la apertura o antes del cierre; la tarde lluviosa acorta el paseo.",
      "At opening or before closing; rainy afternoons cut the walk short."
    ),
    watch: t(
      "Se paga entrada del SINAC en el acceso; confirma la hora de cierre para no quedarte adentro.",
      "SINAC charges entry at the gate; confirm closing time so you don't get locked in."
    ),
  },
  puerto_viejo: {
    do: t(
      "Alterna Salsa Brava y Cocles, alquila bici y cena en el centro.",
      "Alternate Salsa Brava and Cocles, rent a bike, and have dinner downtown."
    ),
    when: t(
      "Todo el año; mira el oleaje antes de nadar.",
      "Year-round; check the swell before swimming."
    ),
    watch: t(
      "La corriente frente a Salsa Brava es fuerte y la ruta 256 se llena los fines de semana.",
      "The current off Salsa Brava is strong and Route 256 fills up on weekends."
    ),
  },
  punta_cocles: {
    do: t(
      "Camina la playa larga, surfea ola suave y espera el atardecer junto al río.",
      "Walk the long beach, catch a soft wave, and wait for sunset by the river."
    ),
    when: t(
      "Atardecer para la luz; mañana para menos viento y algo de sombra.",
      "Sunset for light; morning for less wind and some shade."
    ),
    watch: t(
      "Ojo con la desembocadura del río y las corrientes: no cruces a nado si trae fuerza.",
      "Mind the river mouth and rip currents: don't swim across when the river runs strong."
    ),
  },
  siquirres: {
    do: t(
      "Asómate al andén del tren, cruza el puente del río y toma café cerca de la vía.",
      "Visit the train platform, cross the river bridge, and grab coffee by the tracks."
    ),
    when: t(
      "Parada de paso en la ruta 32: media hora alcanza para estirar y comer algo.",
      "A stopover on Route 32: half an hour is enough to stretch and eat."
    ),
    watch: t(
      "Es nudo de buses: confirma en boletería el enlace antes de seguir.",
      "It's a bus hub: confirm your connection at the ticket office before moving on."
    ),
  },
  bribri: {
    do: t(
      "Compra cacao y chocolate artesanal en casas locales y pasa por el mercado.",
      "Buy cacao and handmade chocolate from local homes and stop by the market."
    ),
    when: t(
      "De día y con un anfitrión local para tours comunitarios.",
      "Daytime, with a local host for community tours."
    ),
    watch: t(
      "Es territorio indígena Bribri: se entra con respeto y permiso; pregunta antes de fotografiar.",
      "This is Bribri indigenous territory: enter with respect and permission; ask before photographing."
    ),
  },
  manzanillo: {
    do: t(
      "Recorre el refugio Gandoca-Manzanillo: playas, manglares y senderos cortos.",
      "Explore the Gandoca-Manzanillo refuge: beaches, mangroves, and short trails."
    ),
    when: t(
      "Mañana para ver fauna; el pueblo es pequeño y tranquilo.",
      "Morning for wildlife; the village is small and quiet."
    ),
    watch: t(
      "Revisa el horario del último bus de regreso antes de caminar largo.",
      "Check the last bus back before heading out on a long walk."
    ),
  },
  sixaola: {
    do: t(
      "Cruza el puente fronterizo hacia Panamá o mira trabajar el río Sixaola.",
      "Cross the border bridge into Panama or watch the Sixaola river work."
    ),
    when: t(
      "Temprano si sigues a Panamá: el trámite pide pasaporte y el cruce cierra de noche.",
      "Early if you're heading to Panama: bring your passport and note the crossing closes at night."
    ),
    watch: t(
      "Verifica requisitos de entrada y horario del puente; no vale arriesgar la última hora.",
      "Check entry requirements and bridge hours; don't risk the last hour."
    ),
  },
  hitoy: {
    do: t(
      "Bosque tropical húmedo y senderos de la reserva cerca de la estación de guardaparques.",
      "Wet tropical forest and reserve trails near the ranger station."
    ),
    when: t(
      "Época con menos lluvia y salida temprano; el acceso es largo desde Limón.",
      "Drier season with an early start; the access is long from Limón."
    ),
    watch: t(
      "Coordina con guardaparques o guía local, y lleva agua y repelente.",
      "Coordinate with rangers or a local guide, and bring water and repellent."
    ),
  },
  tortuguero: {
    do: t(
      "Navega los canales, busca tortugas en temporada y camina el pueblo sin carros.",
      "Navigate the canals, look for turtles in season, and walk the car-free village."
    ),
    when: t(
      "Consulta el calendario de temporada de arriba: manda la anidación y nadie garantiza avistamientos.",
      "Check the season calendar above: nesting drives it, and sightings are never guaranteed."
    ),
    watch: t(
      "Solo se llega en lancha: no dejes la última corrida desde La Pavona para media tarde.",
      "You can only get there by boat: don't leave the last run from La Pavona for late afternoon."
    ),
  },
  punta_mona: {
    do: t(
      "Reserva con senderos y playas casi vírgenes; se visita con tour de día desde Manzanillo.",
      "A reserve with trails and near-virgin beaches; visit on a day tour from Manzanillo."
    ),
    when: t(
      "Con tour guiado y mar tranquila; el camino no es para improvisar.",
      "On a guided tour with calm seas; the route isn't for improvising."
    ),
    watch: t(
      "Es reserva privada con entrada o tour; no hay servicios permanentes.",
      "It's a private reserve with an entry fee or tour; there are no permanent services."
    ),
  },
};
