/**
 * FORMA — todo el texto visible para la usuaria.
 *
 * Centralizado en un solo archivo para mantener un tono coherente y dejar la
 * puerta abierta a traducir sin tocar la lógica. No es un sistema i18n
 * completo a propósito: la app tiene una sola usuaria y un solo idioma.
 *
 * Tono: entrenadora tranquila y competente. Sin gritos, sin culpa, sin
 * promesas estéticas, sin quemar calorías como métrica de éxito.
 */

export const COPY = {
  appName: 'FORMA',

  nav: {
    home: 'Inicio',
    train: 'Entrenar',
    progress: 'Progreso',
    settings: 'Ajustes',
  },

  onboarding: {
    s1Title: 'Tu programa. Sin tener que pensar qué toca.',
    s1Points: [
      '3 entrenamientos por semana',
      '12 semanas',
      'Progresión automática',
      'Sesiones de menos de una hora',
    ],
    s1Cta: 'COMENZAR',

    s2Title: 'Tus objetivos',
    s2Note: 'Ya está configurado. No hace falta elegir nada.',
    goals: [
      'Desarrollar glúteos',
      'Desarrollar piernas',
      'Fortalecer el core',
      'Mejorar fuerza y composición corporal',
    ],

    s3Title: 'Frecuencia',
    s3Main: '3 entrenamientos principales',
    s3Optional: '+ 1 sesión opcional',
    s3Note: 'Si haces los 3 entrenamientos principales, completaste el 100% de la semana.',

    s4Title: '¿Qué mancuernas hay?',
    s4Note: 'Marca las que existen en tu gimnasio. Nunca te vamos a pedir un peso que no esté.',

    s5Title: '¿Qué barra utilizas?',
    s5Options: ['45 lb', '35 lb', '25 lb', '15 lb', 'Otro', 'No sé todavía'],
    s5Note: 'Se puede cambiar después en Ajustes.',

    s6Title: '¿Qué discos hay?',
    s6Note: 'Sirven para calcular exactamente qué poner en cada lado de la barra.',

    s7Title: 'La polea',
    s7Question: '¿Cómo se muestra la resistencia?',
    s7Lb: 'En libras',
    s7Level: 'En niveles o placas',
    s7Note: 'Si son niveles, los usamos tal cual. No inventamos equivalencias en libras.',

    s8Title: 'Tu programa está listo.',
    s8Cta: 'VER MI PRIMER ENTRENAMIENTO',

    next: 'Continuar',
    back: 'Atrás',
  },

  home: {
    nextLabel: 'PRÓXIMO',
    start: 'EMPEZAR',
    weekComplete: 'SEMANA COMPLETADA',
    weekCompleteRatio: '3 / 3',
    somethingElse: '¿Quieres hacer algo más?',
    optional: 'OPCIONAL',
    optionalNote: 'No hacerla está perfectamente bien. Tu semana ya está completa.',
    lastWorkout: 'Último entrenamiento',
    nextGoal: 'Próximo objetivo',
    noHistory: 'Todavía no hay entrenamientos registrados.',
    completeWeek: (week) => `Completar la semana ${week}`,
    recoveryTitle: 'Recuperación recomendada',
    recoveryBody: 'Las últimas dos sesiones costaron más de lo normal. La próxima la hacemos algo más corta y sin buscar marcas.',
    resumeTitle: 'Tienes un entrenamiento en curso',
    resume: 'CONTINUAR ENTRENAMIENTO',
    discard: 'Descartar',
    programDone: '12 SEMANAS COMPLETADAS',
    seeSummary: 'Ver resumen del programa',
    programDoneBody:
      'Terminaste las 36 sesiones del programa. No hay una semana 13: para volver a '
      + 'empezar, reinicia el programa desde Ajustes (tu historial se conserva).',
    programDoneOptional:
      'Mientras decides, la sesión opcional sigue disponible cuando te apetezca moverte.',
  },

  pre: {
    duration: (min) => `≈ ${min} min`,
    exercises: (n) => `${n} ejercicios`,
    energy: '¿Cómo te sientes hoy?',
    energyOptions: { low: 'Baja', normal: 'Normal', high: 'Muy bien' },
    energyNote: 'Es solo información. No cambia tu entrenamiento por sí sola.',
    quick: 'Tengo sólo 30 minutos',
    quickOn: 'Versión de 30 minutos activada',
    start: 'EMPEZAR ENTRENAMIENTO',
    barbellOfferTitle: '¿Pasamos el hip thrust a la barra?',
    barbellOfferReason: {
      dumbbell_ceiling:
        'Ya estás usando la mancuerna más pesada que tienes y el siguiente paso pide más peso. '
        + 'Con la barra puedes seguir subiendo de a poco durante meses.',
      mastery:
        'Ya dominas el movimiento y estás fuera de las semanas de aprendizaje. '
        + 'La barra permite subir el peso en escalones más finos.',
    },
    barbellOfferNote:
      'Empezarías con la barra sola para encontrar tu peso. Tu historial con mancuerna se conserva. '
      + 'Necesitarás una almohadilla o una toalla doblada sobre la cadera.',
    barbellOfferAccept: 'Probar con barra',
    barbellOfferDecline: 'Seguir con mancuerna',
    barbellOfferAccepted: 'Hecho. El hip thrust pasa a la barra y se calibrará esta sesión.',
    barbellOfferDeclined: 'Perfecto, seguimos con mancuerna. No te lo vuelvo a preguntar.',
    warmup: 'Calentamiento',
    warmupBody: '5 minutos suaves en caminadora, bici, remo o SkiErg. Sin prisa.',
    plan: 'Plan de hoy',
  },

  workout: {
    exit: 'Salir',
    exitConfirm: '¿Salir del entrenamiento? Se guarda donde vas y puedes continuar después.',
    exerciseOf: (i, n) => `Ejercicio ${i} de ${n}`,
    setOf: (i, n) => `SERIE ${i} DE ${n}`,
    reps: (min, max) => `${min}–${max} reps`,
    repsPerSide: (min, max) => `${min}–${max} reps por lado`,
    howTo: '¿Cómo lo hago?',
    change: 'Cambiar ejercicio',
    done: 'TERMINÉ LA SERIE',
    repsQuestion: 'Repeticiones realizadas',
    rirQuestion: '¿Cuántas más podrías haber hecho?',
    techniqueQuestion: '¿Cómo estuvo?',
    save: 'GUARDAR SERIE',
    undo: 'Deshacer última serie',
    rest: 'Descanso',
    addTime: '+30 seg',
    skipRest: 'Saltar descanso',
    restDone: 'Descanso terminado',
    nextExercise: 'Siguiente ejercicio',
    finish: 'TERMINAR ENTRENAMIENTO',
    warmupSets: 'Series de aproximación (opcionales)',
    warmupNote: 'No son series efectivas. Sirven para llegar cómoda al peso de trabajo.',
    plateSetup: 'Cómo cargar la barra',
    perSideLabel: 'Cada lado',
    barLabel: 'Barra',
    plateInexact: (total) =>
      `Con tus discos no se puede armar ese peso exacto. Lo más cercano son ${total} lb: usa eso.`,
    loggedSets: 'Series registradas',
    edit: 'Editar',
    skip: 'Saltar ejercicio',
    calibrationTitle: 'CALIBRACIÓN',
    calibrationBody: 'Vamos a encontrar un peso cómodo para empezar. Esto no es una prueba máxima.',
    calibrationSet: (n) => `Intento ${n} de 3 · ~10 repeticiones`,
    calibrationRepsQuestion: '¿Cuántas repeticiones más crees que podrías haber hecho?',
  },

  technique: {
    good: 'Bien',
    degraded: 'Perdí un poco la técnica',
    pain: 'Tuve que parar / dolor',
  },

  rirHelp: {
    4: 'Bastantes más; estuvo relativamente fácil.',
    3: 'Podría haber hecho unas tres más.',
    2: 'Difícil, pero todavía controlado.',
    1: 'Probablemente sólo una más.',
    0: 'No habría salido otra repetición buena.',
  },

  howTo: {
    prep: 'Preparación',
    movement: 'Movimiento',
    rom: 'Hasta dónde llegar',
    avoid: 'Evita',
    close: 'Cerrar',
  },

  substitution: {
    title: 'Cambiar ejercicio',
    why: '¿Por qué?',
    reasons: {
      equipment_busy: 'Equipo ocupado',
      dislike: 'No me gusta',
      pain: 'Me molesta',
      other: 'Otro',
    },
    sessionNote: 'Solo por hoy. Tu programa no cambia.',
    permanentNote: 'Se reemplaza en tu programa a partir de ahora.',
    painNote: 'Detén este ejercicio. Vamos a probar una alternativa. Si la molestia persiste o es importante, considera consultar a un profesional.',
    none: 'No hay una alternativa válida con el equipo configurado. Puedes saltar este ejercicio hoy: no rompe tu progreso.',
    choose: 'Elige una alternativa',
    recalibrateNote: 'Es un movimiento nuevo, así que buscamos su peso cómodo antes de empezar.',
  },

  complete: {
    title: 'ENTRENAMIENTO COMPLETADO',
    minutes: (m) => `${m} min`,
    summary: (ex, sets) => `${ex} ejercicios · ${sets} series efectivas`,
    today: 'HOY',
    pr: 'NUEVA MEJOR MARCA',
    nextTime: (load) => `Próxima vez: ${load}`,
    weekDone: 'Con esta sesión cierras la semana.',
    backHome: 'VOLVER AL INICIO',
    quickNote: 'Versión de 30 minutos. Cuenta igual que cualquier otro entrenamiento.',
    recoveryNote: 'Sesión de recuperación. Volvemos a lo normal en la siguiente.',
  },

  progress: {
    title: 'Progreso',
    weekOf: (a, b) => `Semana ${a} de ${b}`,
    workoutsDone: (a, b) => `${a} / ${b} entrenamientos principales completados`,
    programProgress: 'Avance del programa',
    legacyKgPill: 'histórico en kg',
    weeksDone: (n) => `${n} ${n === 1 ? 'semana completada' : 'semanas completadas'}`,
    trends: 'Tendencias por ejercicio',
    start: 'Inicio',
    current: 'Actual',
    noData: 'Las gráficas aparecen cuando haya al menos dos sesiones registradas de un ejercicio.',
    history: 'HISTORIAL',
    today: 'Hoy',
    previous: 'Anterior',
    body: 'Medidas y fotos',
    bodyOptional: 'Opcional. Puedes ignorar esta sección por completo.',
    bodyAdd: 'Registrar medición',
    weight: 'Peso (kg)',
    waist: 'Cintura (cm)',
    hips: 'Cadera (cm)',
    thigh: 'Muslo (cm)',
    photo: 'Foto (se queda en este dispositivo)',
    photoReady: 'Foto lista. Se guardará al tocar Guardar.',
    photosTitle: 'Fotos de progreso',
    photosNote: 'Sólo en este dispositivo. No se incluyen en el backup: guárdalas aparte si te importan.',
    photoDelete: 'Borrar foto',
    noPhotos: 'Todavía no has guardado fotos.',
    save: 'Guardar',
    noSessions: 'Todavía no hay sesiones registradas.',
    summaryTitle: '12 SEMANAS COMPLETADAS',
    bestImprovements: 'Mayores progresos',
  },

  settings: {
    title: 'Ajustes',
    equipment: 'Equipo',
    dumbbells: 'Mancuernas disponibles (lb)',
    barbell: 'Peso de la barra (lb)',
    plates: 'Discos disponibles (lb)',
    cable: 'Polea',
    machines: 'Máquinas de cardio',
    data: 'Datos',
    export: 'EXPORTAR BACKUP',
    exportNote: 'Genera un archivo JSON con todo tu programa e historial.',
    import: 'IMPORTAR BACKUP',
    importNote: 'Se valida antes de reemplazar nada.',
    importOk: 'Backup restaurado correctamente.',
    importInvalid: 'Ese archivo no es un backup válido de FORMA. No se cambió nada.',
    reset: 'REINICIAR PROGRAMA',
    resetKeep: 'Reiniciar programa y conservar historial',
    resetAll: 'Borrar todos los datos',
    resetConfirm: 'Escribe BORRAR para confirmar',
    privacy: 'Privacidad',
    privacyTitle: 'Tus datos se guardan en este dispositivo.',
    privacyBody: 'Sin cuenta. Sin nube. Sin analítica. Sin subir fotos a ningún lado. Si borras los datos del navegador, se borra todo, por eso conviene exportar un backup de vez en cuando.',
    about: 'Acerca del programa',
    optionalDay: 'Mostrar la sesión opcional',
    storageFallback: 'Este navegador no permitió guardar datos de forma permanente. Puedes entrenar, pero al cerrar se perderá lo registrado. Exporta un backup si quieres conservarlo.',
  },

  about: {
    title: 'Acerca del programa',
    body: [
      'El entrenamiento de fuerza produce aumentos reales de fuerza y masa muscular en mujeres. No "tonifica" ni "quema grasa localizada": desarrolla músculo.',
      'El volumen semanal suficiente importa, y la hipertrofia ocurre en varios rangos de repeticiones siempre que las series sean suficientemente exigentes.',
      'Lo que más pesa no es el rango mágico de repeticiones, sino la cercanía al fallo. No hace falta llegar al fallo absoluto en cada serie.',
      'La sobrecarga progresiva es la base: por eso este programa repite los mismos ejercicios y busca mejorar en ellos en lugar de cambiarlos cada semana.',
      'Los pesos libres son perfectamente válidos para ganar músculo y fuerza. No hacen falta máquinas.',
      'El descanso suficiente entre series exigentes ayuda a rendir mejor en las siguientes.',
      'La constancia es, en la práctica, el factor que más determina el resultado.',
      'La definición muscular visible también depende de la composición corporal general, la alimentación, el descanso, la proteína, el sueño y la genética. Este programa se ocupa del entrenamiento.',
    ],
    disclaimer: 'FORMA es una app de entrenamiento, no un dispositivo médico. No diagnostica lesiones. Si algo te duele de forma persistente o importante, consulta a un profesional.',
  },

  unitChange: {
    title: 'LAS CARGAS AHORA VAN EN LIBRAS',
    body:
      'Antes la app mostraba las cargas en kilos. Ahora usa libras (lb), que es lo que marcan '
      + 'las mancuernas y los discos de tu gimnasio.',
    whyNoConversion:
      'No convertí tus pesos anteriores automáticamente porque no sabía si aquel "15" era '
      + '15 kg o 15 lb, y prescribirte un peso equivocado sería peor que empezar de nuevo.',
    whatKept: 'Se conserva tu peso corporal, tus medidas, tus fotos y el historial de sesiones.',
    whatReset: 'Se vuelven a calibrar las cargas de los ejercicios en tu próxima sesión.',
    reviewEquipment: 'Revisar mi equipo en libras',
    acknowledge: 'Entendido',
    bodyWeightStaysKg: 'Tu peso corporal y tus medidas siguen en kg y cm.',
  },

  errors: {
    noEquipment: 'Falta configurar el equipo. Ve a Ajustes para completarlo.',
    genericTitle: 'Algo no salió bien',
    generic: 'Ocurrió un problema inesperado. Tus datos siguen guardados.',
    photoUnsupported: 'Ese archivo no parece una imagen compatible.',
    duplicateComplete: 'Este entrenamiento ya se había registrado.',
  },

  common: {
    cancel: 'Cancelar',
    confirm: 'Confirmar',
    close: 'Cerrar',
    yes: 'Sí',
    no: 'No',
    lb: 'lb',
    kgBodyweight: 'kg',
  },
};

/**
 * Mensajes de la entrenadora según el código de razón del motor de progresión.
 * @type {Record<string,(ctx:{load?:string, reps?:number})=>string>}
 */
export const PROGRESSION_MESSAGES = {
  pain: () => 'Detenemos este ejercicio por hoy. Vamos a probar una alternativa.',
  technique_first: () => 'Hoy mantenemos el peso y afinamos la técnica antes de subir.',
  technique_decrease: (c) => `Bajamos a ${c.load} para mantener repeticiones de calidad.`,
  repeat_and_stabilize: () => 'Repetimos este peso hasta que salga más sólido.',
  decrease_too_heavy: (c) => `Vamos a ajustar un poco la carga: ${c.load}. Así mantenemos repeticiones de calidad.`,
  at_minimum_load: () => 'Ya estamos en la carga más ligera disponible. Vamos por técnica y control.',
  increase: (c) => `Muy bien. La próxima vez subimos a ${c.load}.`,
  increase_unavailable: () => 'Llegaste al tope de peso disponible aquí. Seguimos sumando repeticiones.',
  consolidate: () => 'Mantenemos el peso una sesión más para consolidar.',
  progress_reps: (c) => `Hoy mantenemos el peso e intentamos ${c.reps ? `llegar a ${c.reps} repeticiones` : 'una repetición más'}.`,
  repeat: () => 'Repetimos la misma prescripción.',
  intra_session_reduce: (c) => `Vamos a ajustar. Bajamos a ${c.load} para mantener repeticiones de calidad.`,
};

/** Mensajes de calibración. */
export const CALIBRATION_MESSAGES = {
  too_light: (c) => `Se ve cómodo. Probamos con ${c.load}.`,
  accept_good: () => 'Ese es tu peso de inicio. Esta serie ya cuenta.',
  accept_max_available: () => 'Es el peso más alto disponible. Empezamos aquí.',
  accept_last_attempt: (c) => `Empezamos en ${c.load}.`,
  slightly_heavy: (c) => `Un poco pesado para empezar. Arrancamos en ${c.load}.`,
  too_heavy: (c) => `Bajamos a ${c.load} para empezar cómoda.`,
  accept_at_minimum: () => 'Empezamos con la carga más ligera disponible.',
  technique_reduce: (c) => `Bajamos a ${c.load} para que la técnica salga limpia.`,
  technique_hold: () => 'Mantenemos este peso y trabajamos la técnica.',
  technique_at_minimum: () => 'Ya estamos en lo más ligero. Vamos despacio con la técnica.',
  pain: () => 'Detenemos aquí. Vamos a probar una alternativa.',
};

/** Mensajes de regreso tras una pausa. */
export const RETURN_MESSAGES = {
  return_normal: null,
  return_short_gap: () => 'Retomamos donde lo dejaste. Hoy vamos con un margen cómodo.',
  return_medium_gap: () => 'Pasaron un par de semanas. Bajamos un punto la carga para volver bien.',
  return_long_gap: () => 'Pasó un tiempo. Vamos a volver a buscar tus pesos cómodos, sin perder nada de tu historial.',
};
