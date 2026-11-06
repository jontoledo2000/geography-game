/**
 * Spanish UI messages: the source of the `Messages` type. Other locales must provide every key.
 * Sentences avoid articles or agreement that depend on the country (e.g. "Has tocado Austria").
 */
export const es = {
  app: {
    loading: 'Cargando mapa…',
    loadFailed: 'No se pudo cargar el mapa. Recarga la página.',
    back: 'Inicio',
  },
  home: {
    title: 'Geografía',
    subtitle: 'Europa',
    explore: 'Explorar el mapa',
    exploreHint: 'Toca un país para identificarlo.',
    locate: 'Localizar países',
    locateHint: 'Encuentra en el mapa el país que se te pide.',
    place: 'Colocar países',
    placeHint: 'Arrastra la silueta de cada país hasta su sitio.',
    flags: 'Banderas',
    flagsHint: 'Reconoce las banderas de Europa.',
    capitals: 'Capitales',
    capitalsHint: 'Relaciona cada país con su capital.',
  },
  map: {
    regionLabel:
      'Mapa de Europa. Teclas: + y − para ampliar o reducir, flechas para desplazar, 0 para encuadrar.',
    zoomIn: 'Acercar',
    zoomOut: 'Alejar',
    fit: 'Encuadrar Europa',
    candidatesLabel: 'Hay varios países cerca. ¿Cuál querías elegir?',
    candidatesTitle: '¿Cuál?',
  },
  status: {
    sovereign: 'Estado soberano',
    partially_recognized: 'Reconocimiento internacional limitado',
    territory: 'Territorio dependiente',
  },
  explorer: {
    panelLabel: 'País seleccionado',
    hint: 'Toca o haz clic en un país para identificarlo.',
    setLabel: 'Conjunto de países',
    sovereignty: (name: string) => `soberanía: ${name}`,
    territoryNote: 'Los territorios no puntúan como respuesta en los modos de juego.',
    inSet: (set: string) => `Incluido en «${set}».`,
    outsideSet: (set: string) => `Fuera de «${set}» (contexto).`,
  },
  gameSet: {
    'europe-m49': 'Europa (ONU M49)',
    'europe-extended': 'Europa',
    'europe-with-transcontinental': 'Europa y países transcontinentales',
  } as Record<string, string>,
  game: {
    setLabel: 'Conjunto de países',
    start: 'Empezar',
    invalidSeed: 'Semilla no válida: se jugará una partida aleatoria.',
    unknownSet: 'Conjunto desconocido: se usará el conjunto por defecto.',
    unknownDirection: 'Tipo de pregunta desconocido: se usará la mezcla.',
    seedLabel: (seed: string) => `Partida ${seed}`,
    progress: (n: number, total: number) => `${n}/${total}`,
    progressLabel: (n: number, total: number) => `Pregunta ${n} de ${total}`,
    attemptsLabel: (left: number) => (left === 1 ? 'Queda 1 intento' : `Quedan ${left} intentos`),
    score: (points: number) => `${points} pts`,
    /** Feedback of a correct answer where points are not shown (guided sessions, reviews). */
    correctPlain: '¡Correcto!',
    menu: 'Opciones de la partida',
    restart: 'Reiniciar',
    abandon: 'Abandonar',
    confirmRestart: '¿Reiniciar la partida?',
    confirmAbandon: '¿Abandonar la partida?',
    yes: 'Sí',
    no: 'No',
    continue: 'Continuar',
  },
  locate: {
    title: 'Localizar países',
    rules: '10 países · 3 intentos por país · 100, 60 o 30 puntos según el intento.',
    smallCountries: 'Los países muy pequeños aparecen como puntos al ampliar el mapa.',
    question: 'Encuentra',
    feedback: {
      correct: (points: number) => `¡Correcto! +${points}`,
      wrong: (name: string, left: number) =>
        `Has tocado ${name}. ${left === 1 ? 'Queda 1 intento' : `Quedan ${left} intentos`}.`,
      revealed: (name: string) => `La respuesta era ${name}.`,
      notInGame: (name: string) => `Fuera de esta partida: ${name}.`,
      repeated: (name: string) => `Ya habías descartado ${name}.`,
    },
  },
  place: {
    title: 'Colocar países',
    rules: '10 países · 3 intentos por país · 100, 60 o 30 puntos según el intento.',
    howTo: 'Arrastra la silueta hasta su sitio y pulsa Comprobar. Soltarla no gasta intentos.',
    question: 'Coloca',
    check: 'Comprobar',
    bringPiece: 'Traer la pieza al centro',
    pieceKeys: 'Flechas: mover la pieza (Mayús: más fino). Intro: comprobar.',
    feedback: {
      correct: (points: number) => `¡Correcto! +${points}`,
      wrong: (left: number) =>
        `No es ahí. ${left === 1 ? 'Te queda 1 intento' : `Te quedan ${left} intentos`}.`,
      revealed: (name: string) => `Era aquí: ${name}.`,
    },
  },
  flags: {
    title: 'Banderas',
    rules: '10 preguntas · 4 opciones · 2 intentos · 100 o 40 puntos según el intento.',
    directions: {
      mix: 'Mezcla',
      'to-country': 'Bandera → país',
      'from-country': 'País → bandera',
    } as Record<'mix' | 'to-country' | 'from-country', string>,
  },
  capitals: {
    title: 'Capitales',
    rules: '10 preguntas · 4 opciones · 2 intentos · 100 o 40 puntos según el intento.',
    directions: {
      mix: 'Mezcla',
      'to-country': 'Capital → país',
      'from-country': 'País → capital',
    } as Record<'mix' | 'to-country' | 'from-country', string>,
  },
  choice: {
    directionLabel: 'Preguntas',
    flagToCountry: '¿De qué país es esta bandera?',
    countryToFlag: (country: string) => `¿Cuál es la bandera de ${country}?`,
    capitalToCountry: (city: string) => `¿De qué país es capital ${city}?`,
    countryToCapital: (country: string) => `¿Cuál es la capital de ${country}?`,
    cityOf: (name: string) => `la ciudad de ${name}`,
    flagAlt: 'Bandera',
    mistakes: {
      flagToCountry: (country: string, chosen: string) =>
        `Bandera de ${country}: elegiste ${chosen}`,
      countryToFlag: (country: string, count: number) =>
        `Bandera de ${country}: elegiste ${count === 1 ? 'otra bandera' : 'otras banderas'}`,
      countryToCapital: (country: string, chosen: string) =>
        `Capital de ${country}: elegiste ${chosen}`,
      capitalToCountry: (capital: string, country: string, chosen: string) =>
        `${capital}, capital de ${country}: elegiste ${chosen}`,
    },
    option: (n: number) => `Opción ${n}`,
    keysHint: 'Teclas 1–4 para elegir.',
    feedback: {
      correct: (points: number) => `¡Correcto! +${points}`,
      wrong: (left: number) =>
        left === 1 ? 'No. Te queda 1 intento.' : `No. Te quedan ${left} intentos.`,
      revealed: (answer: string) => `Era ${answer}.`,
      revealedFlag: (n: number) => `Era la opción ${n}.`,
    },
  },
  results: {
    title: 'Resultados',
    score: (score: number, max: number) => `${score} / ${max}`,
    accuracy: (pct: number) => `Precisión: ${pct} %`,
    firstTry: (n: number, total: number) => `A la primera: ${n} de ${total}`,
    correct: (n: number, total: number) => `Aciertos: ${n} de ${total}`,
    mistakesTitle: 'Para repasar',
    noMistakes: 'Sin errores. ¡Perfecto!',
    mistake: (question: string, tapped: string) => `${question}: tocaste ${tapped}`,
    and: 'y',
    review: 'Ver en el mapa',
    playAgain: 'Jugar otra vez',
    replay: 'Repetir partida',
    copyLink: 'Copiar enlace',
    copied: 'Enlace copiado',
    linkLabel: 'Enlace para repetir esta partida',
    placeMistake: (question: string, attempts: string) => `${question}: ${attempts}`,
    placeAttempt: (km: number, where: string) => `a ${km} km (${where})`,
    landedOn: (name: string) => `sobre ${name}`,
    atSea: 'en el mar',
  },
  learning: {
    nouns: {
      location: 'países',
      shape: 'siluetas',
      flag: 'banderas',
      capital: 'capitales',
    },
    welcome: {
      title: 'Geografía',
      tagline: 'Aprende los países de Europa jugando.',
      start: 'Empezar',
      expert: 'Ya sé geografía: ponme a prueba',
      restore: 'Restaurar una copia',
    },
    today: {
      title: 'Hoy',
      reviewTitle: 'Comprueba lo que has visto',
      reviewDetail: (n: number, noun: string) =>
        `${n} ${noun}, incluidos los que se te resistieron · 1 min`,
      groupTitle: (group: string) => `Conoce: ${group}`,
      groupDetail: (n: number) => `${n} países · unos 2 min`,
      tryTitle: {
        location: '¿Dónde está cada país de Europa?',
        shape: '¿Sabes colocar las siluetas de Europa?',
        flag: '¿Cuántas banderas europeas reconoces?',
        capital: '¿Cuántas capitales europeas sabes?',
      } as Record<string, string>,
      tryDetail: '10 preguntas · aún no lo has jugado',
      quickTitle: (mode: string) => `Partida rápida: ${mode}`,
      quickDetail: '10 preguntas',
      play: 'Jugar',
      atlas: 'Mi atlas',
      free: 'Jugar libre',
      data: 'Copia de seguridad',
    },
    intro: {
      progress: (n: number, total: number) => `${n} de ${total}`,
      hint: 'Toca el país resaltado o pulsa Siguiente.',
      next: 'Siguiente',
      skip: 'Saltar',
      back: 'Salir',
    },
    summary: {
      title: 'Lo que has aprendido',
      started: 'Has empezado tu atlas. Mañana comprobaremos si lo recuerdas.',
      change: (name: string, level: string) => `${name}: ${level}`,
      noChanges: 'Esta vez no ha cambiado ningún nivel.',
      tomorrow: (names: string) => `Vuelven mañana: ${names}`,
      confused: (name: string, other: string) => `${name}: lo confundiste con ${other}`,
      next: (group: string) => `Siguiente: ${group}`,
      continue: 'Seguir',
      today: 'Ir a Hoy',
    },
    line: (up: number, down: number) =>
      up === 0 && down === 0
        ? 'Aprendizaje: sin cambios de nivel'
        : `Aprendizaje: ${up} suben de nivel${down > 0 ? ` · ${down} bajan` : ''}`,
    levels: {
      new: 'Nuevo',
      learning: 'Aprendiendo',
      known: 'Sabido',
      mastered: 'Dominado',
    },
    atlas: {
      title: 'Mi atlas',
      legend: (mastered: number, known: number, learning: number, fresh: number, total: number) =>
        `Ubicación (${total} países): ${mastered} dominados · ${known} sabidos · ${learning} aprendiendo · ${fresh} nuevos`,
      reviewNote: 'Contorno discontinuo: para repasar.',
      countryLevel: (level: string) => `Ubicación: ${level}`,
      toReview: 'Para repasar',
    },
    data: {
      title: 'Copia de seguridad',
      storage:
        'Tu progreso se guarda en este navegador. Los navegadores pueden borrarlo; haz una copia de vez en cuando.',
      export: 'Exportar progreso',
      import: 'Importar progreso',
      importHint:
        'Un archivo exportado antes, desde este u otro navegador. Se combina con lo que ya tienes.',
      valid: 'Archivo válido.',
      merged: (added: number, extended: number, conflicts: number) =>
        `Datos fusionados: ${added} partidas nuevas, ${extended} completadas${conflicts > 0 ? `, ${conflicts} en conflicto (se conservan ambas versiones)` : ''}.`,
      future: (n: number) =>
        `${n} ${n === 1 ? 'partida tiene' : 'partidas tienen'} fecha futura: no contarán hasta que llegue su fecha.`,
      saved: 'Progreso guardado en este navegador.',
      notSaved:
        'No se ha podido guardar: puedes seguir jugando en esta pestaña, pero el progreso guardado no ha cambiado.',
      nothingNew: 'Ese archivo no añade nada nuevo.',
      invalid: 'Ese archivo no es una copia válida del progreso. No se ha cambiado nada.',
      newer: 'Ese archivo es de una versión más reciente de la app. No se ha cambiado nada.',
      tooLarge: 'Ese archivo es demasiado grande. No se ha cambiado nada.',
      back: 'Volver a Hoy',
    },
    save: {
      notSaving: 'El progreso no se está guardando en este navegador.',
      preserved:
        'Tu progreso guardado no se podía leer. No lo hemos borrado: en este navegador empiezas de nuevo.',
      newer: 'Este progreso es de una versión más reciente de la app: no se modificará.',
      tooLarge: 'El progreso es demasiado grande para guardarlo en este navegador.',
      nearLimit: 'El progreso ocupa casi todo el espacio del navegador. Haz una copia.',
      otherTab: 'La app está abierta en otra pestaña: el progreso se combina.',
      clock: 'La fecha del dispositivo parece incorrecta: las respuestas no se guardan.',
    },
    groups: {
      anchors: 'Anclas',
      atlantic: 'Atlántico',
      central: 'Centro',
      nordic: 'Nórdicos',
      east: 'Este',
      baltic: 'Bálticos',
      'west-balkans': 'Balcanes occidentales',
      'south-balkans': 'Balcanes del sur y Mediterráneo oriental',
      microstates: 'Microestados',
    } as Record<string, string>,
  },
};

export type Messages = typeof es;
