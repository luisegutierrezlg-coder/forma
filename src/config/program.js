/**
 * FORMA — configuración del programa.
 *
 * Fuente única de verdad para: definiciones de ejercicio, slots, entrenamientos
 * A/B/C/D y fases. El motor de entrenamiento no contiene números mágicos:
 * todo lo programable vive aquí.
 */

// ─────────────────────────────────────────────────────────────
// FASES (12 semanas)
// ─────────────────────────────────────────────────────────────

/** @type {{id:import('../types.js').ProgramPhase, label:string, weeks:[number,number], rir:[number,number], blurb:string}[]} */
export const PHASES = [
  {
    id: 'learn',
    label: 'APRENDER',
    weeks: [1, 2],
    rir: [3, 4],
    blurb: 'Aprender la técnica, calibrar cargas y construir el hábito. Volumen intencionalmente bajo.',
  },
  {
    id: 'build',
    label: 'CONSTRUIR',
    weeks: [3, 5],
    rir: [2, 3],
    blurb: 'Subimos volumen y empezamos progresión constante.',
  },
  {
    id: 'progress',
    label: 'PROGRESAR',
    weeks: [6, 9],
    rir: [1, 2],
    blurb: 'Sobrecarga progresiva sostenida manteniendo la técnica.',
  },
  {
    id: 'consolidate',
    label: 'CONSOLIDAR',
    weeks: [10, 12],
    rir: [1, 2],
    blurb: 'Consolidar técnica y cerrar el programa más fuerte que al inicio.',
  },
];

export const PROGRAM_WEEKS = 12;
export const CORE_WORKOUTS_PER_WEEK = 3;
/** @type {import('../types.js').WorkoutId[]} */
export const CORE_SEQUENCE = ['A', 'B', 'C'];

/** @param {number} week @returns {import('../types.js').ProgramPhase} */
export function getPhaseForWeek(week) {
  const w = Math.max(1, Math.min(PROGRAM_WEEKS, week));
  const phase = PHASES.find((p) => w >= p.weeks[0] && w <= p.weeks[1]);
  return phase ? phase.id : 'consolidate';
}

/** @param {import('../types.js').ProgramPhase} phase */
export function getPhase(phase) {
  return PHASES.find((p) => p.id === phase) || PHASES[0];
}

/** Semanas 1–2 usan prescripción "learn"; 3–12 usan "main". */
export function getPrescriptionKey(week) {
  return week <= 2 ? 'learn' : 'main';
}

// ─────────────────────────────────────────────────────────────
// EJERCICIOS
// ─────────────────────────────────────────────────────────────
// loadType: cómo se carga y cómo se muestra la carga.
// loadedVariant: a qué tipo de carga migra un ejercicio que empieza en peso corporal.
// perSide: la prescripción de reps es POR PIERNA/LADO.

/** @type {Record<string, any>} */
export const EXERCISES = {
  // ── Familia hip_thrust ───────────────────────────────────
  hip_thrust_db: {
    id: 'hip_thrust_db',
    name: 'Hip Thrust con mancuerna',
    shortName: 'Hip Thrust',
    family: 'hip_thrust',
    loadType: 'single_dumbbell',
    startingLoad: { type: 'single_dumbbell', lb: 20 },
    restSeconds: 150,
    equipment: ['dumbbell', 'bench'],
    primaryMuscles: ['Glúteo mayor'],
    secondaryMuscles: ['Isquiotibiales', 'Core'],
    cues: ['Espalda alta apoyada', 'Costillas controladas', 'Aprieta glúteos arriba'],
    howTo: {
      prep: 'Siéntate en el suelo con la espalda alta apoyada en el borde del banco. Pies a la anchura de las caderas, espinillas verticales al llegar arriba. Coloca la mancuerna sobre el pliegue de la cadera (usa una toalla o colchoneta si molesta).',
      movement: 'Empuja con los talones y sube la cadera apretando los glúteos. Mantén el mentón ligeramente hacia el pecho y la mirada al frente durante todo el recorrido.',
      rom: 'Sube hasta que el tronco quede paralelo al suelo y la cadera completamente extendida. Baja controlada hasta casi tocar el suelo, sin apoyar por completo entre repeticiones.',
      avoid: ['Arquear la espalda baja para "llegar más alto"', 'Empujar con las puntas de los pies', 'Rebotar en el suelo entre repeticiones'],
    },
  },
  hip_thrust_bb: {
    id: 'hip_thrust_bb',
    name: 'Hip Thrust con barra',
    shortName: 'Hip Thrust',
    family: 'hip_thrust',
    loadType: 'barbell',
    startingLoad: null, // se calibra al cambiar de variante
    restSeconds: 150,
    equipment: ['barbell', 'plates', 'bench'],
    primaryMuscles: ['Glúteo mayor'],
    secondaryMuscles: ['Isquiotibiales', 'Core'],
    cues: ['Espalda alta apoyada', 'Costillas controladas', 'Aprieta glúteos arriba'],
    howTo: {
      prep: 'Siéntate con la espalda alta contra el banco y rueda la barra sobre la cadera con una almohadilla. Pies a la anchura de las caderas.',
      movement: 'Empuja con los talones, extiende la cadera y aprieta glúteos arriba manteniendo las costillas abajo.',
      rom: 'Cadera completamente extendida arriba, tronco paralelo al suelo. Baja controlada.',
      avoid: ['Hiperextender la espalda baja', 'Subir el mentón al techo', 'Cargar la barra sin almohadilla'],
    },
    requiresBarbell: true,
  },
  glute_bridge_db: {
    id: 'glute_bridge_db',
    name: 'Puente de glúteo con mancuerna',
    shortName: 'Puente de glúteo',
    family: 'hip_thrust',
    loadType: 'single_dumbbell',
    startingLoad: { type: 'single_dumbbell', lb: 15 },
    restSeconds: 120,
    equipment: ['dumbbell'],
    primaryMuscles: ['Glúteo mayor'],
    secondaryMuscles: ['Isquiotibiales'],
    cues: ['Espalda baja neutra', 'Talones firmes', 'Aprieta arriba 1 segundo'],
    howTo: {
      prep: 'Tumbada boca arriba, rodillas flexionadas, pies apoyados. Mancuerna sobre la cadera.',
      movement: 'Eleva la cadera apretando los glúteos hasta alinear rodilla-cadera-hombro.',
      rom: 'Sube hasta la extensión completa de cadera y baja sin descansar el peso en el suelo.',
      avoid: ['Arquear la zona lumbar', 'Separar los talones del suelo'],
    },
  },

  // ── Familia squat ────────────────────────────────────────
  goblet_squat: {
    id: 'goblet_squat',
    name: 'Sentadilla Goblet',
    shortName: 'Goblet Squat',
    family: 'squat',
    loadType: 'single_dumbbell',
    startingLoad: { type: 'single_dumbbell', lb: 15 },
    restSeconds: 120,
    equipment: ['dumbbell'],
    primaryMuscles: ['Cuádriceps', 'Glúteos'],
    secondaryMuscles: ['Core'],
    cues: ['Pecho alto', 'Rodillas hacia afuera', 'Baja controlada'],
    howTo: {
      prep: 'Sujeta una mancuerna vertical contra el pecho, codos abajo. Pies a la anchura de los hombros, puntas ligeramente hacia afuera.',
      movement: 'Baja sentándote entre los talones manteniendo el pecho alto y el peso pegado al torso. Sube empujando el suelo.',
      rom: 'Baja tan profundo como puedas sin que la pelvis se "meta" hacia atrás ni la espalda se redondee. Con la práctica, muslos paralelos o algo más.',
      avoid: ['Que las rodillas colapsen hacia adentro', 'Redondear la espalda baja al final del recorrido', 'Despegar los talones'],
    },
  },
  db_front_squat: {
    id: 'db_front_squat',
    name: 'Sentadilla frontal con mancuernas',
    shortName: 'Front Squat',
    family: 'squat',
    loadType: 'double_dumbbell',
    startingLoad: { type: 'double_dumbbell', lbPerHand: 10 },
    restSeconds: 120,
    equipment: ['dumbbell'],
    primaryMuscles: ['Cuádriceps', 'Glúteos'],
    secondaryMuscles: ['Core'],
    cues: ['Codos altos', 'Pecho alto', 'Rodillas hacia afuera'],
    howTo: {
      prep: 'Mancuernas apoyadas sobre los hombros, codos al frente.',
      movement: 'Baja manteniendo el torso lo más vertical posible y sube empujando el suelo.',
      rom: 'Hasta muslos paralelos o algo más, sin perder la posición de la espalda.',
      avoid: ['Dejar caer los codos', 'Redondear la espalda baja'],
    },
  },
  heel_elevated_goblet_squat: {
    id: 'heel_elevated_goblet_squat',
    name: 'Sentadilla Goblet con talones elevados',
    shortName: 'Goblet talones elevados',
    family: 'squat',
    loadType: 'single_dumbbell',
    startingLoad: { type: 'single_dumbbell', lb: 15 },
    restSeconds: 120,
    equipment: ['dumbbell', 'plates'],
    primaryMuscles: ['Cuádriceps', 'Glúteos'],
    secondaryMuscles: ['Core'],
    cues: ['Pecho alto', 'Talones sobre el disco', 'Baja controlada'],
    howTo: {
      prep: 'Coloca los talones sobre dos discos pequeños o una cuña. Mancuerna vertical contra el pecho.',
      movement: 'Baja manteniendo el torso vertical; la elevación permite más profundidad si tienes poca movilidad de tobillo.',
      rom: 'Hasta donde puedas mantener la espalda neutra.',
      avoid: ['Elevar demasiado los talones', 'Perder el apoyo del mediopié'],
    },
  },

  // ── Familia unilateral rodilla ───────────────────────────
  reverse_lunge: {
    id: 'reverse_lunge',
    name: 'Zancada hacia atrás',
    shortName: 'Zancada atrás',
    family: 'unilateral_knee_dominant',
    loadType: 'bodyweight',
    loadedVariant: 'double_dumbbell',
    startingLoad: { type: 'bodyweight' },
    restSeconds: 120,
    perSide: true,
    equipment: ['bodyweight', 'dumbbell'],
    primaryMuscles: ['Glúteos', 'Cuádriceps'],
    secondaryMuscles: ['Core'],
    cues: ['Paso largo hacia atrás', 'Peso en el talón delantero', 'Torso ligeramente inclinado'],
    howTo: {
      prep: 'De pie, pies juntos. Sin peso al principio; después una mancuerna en cada mano.',
      movement: 'Da un paso largo hacia atrás y baja la rodilla trasera hacia el suelo. Empuja con el talón delantero para volver.',
      rom: 'Baja hasta que la rodilla trasera casi toque el suelo, manteniendo el equilibrio.',
      avoid: ['Dar un paso demasiado corto', 'Golpear la rodilla contra el suelo', 'Inclinarte hacia un lado'],
    },
  },
  bulgarian_split_squat: {
    id: 'bulgarian_split_squat',
    name: 'Sentadilla búlgara',
    shortName: 'Búlgara',
    family: 'unilateral_knee_dominant',
    loadType: 'bodyweight',
    loadedVariant: 'double_dumbbell',
    startingLoad: { type: 'bodyweight' },
    restSeconds: 120,
    perSide: true,
    equipment: ['bench', 'bodyweight', 'dumbbell'],
    primaryMuscles: ['Glúteos', 'Cuádriceps'],
    secondaryMuscles: ['Core'],
    cues: ['Pie delantero bien adelantado', 'Torso ligeramente al frente', 'Baja vertical'],
    howTo: {
      prep: 'Apoya el empeine del pie trasero en el banco. El pie delantero suficientemente adelantado para que la rodilla no rebase mucho la punta.',
      movement: 'Baja de forma vertical, con el torso levemente inclinado al frente para cargar más el glúteo. Sube empujando con el talón delantero.',
      rom: 'Baja hasta que el muslo delantero quede aproximadamente paralelo al suelo.',
      avoid: ['Poner el pie delantero demasiado cerca del banco', 'Que la rodilla colapse hacia adentro', 'Empezar con peso antes de dominar el equilibrio'],
    },
  },
  split_squat: {
    id: 'split_squat',
    name: 'Zancada estática',
    shortName: 'Split Squat',
    family: 'unilateral_knee_dominant',
    loadType: 'bodyweight',
    loadedVariant: 'double_dumbbell',
    startingLoad: { type: 'bodyweight' },
    restSeconds: 120,
    perSide: true,
    equipment: ['bodyweight', 'dumbbell'],
    primaryMuscles: ['Glúteos', 'Cuádriceps'],
    secondaryMuscles: ['Core'],
    cues: ['Pies en línea de tren', 'Baja vertical', 'Talón delantero firme'],
    howTo: {
      prep: 'Un pie adelante y otro atrás, ambos apoyados en el suelo, separados lateralmente como sobre dos rieles.',
      movement: 'Baja la rodilla trasera hacia el suelo de forma vertical y vuelve a subir.',
      rom: 'Hasta que la rodilla trasera casi toque el suelo.',
      avoid: ['Pies demasiado juntos lateralmente', 'Inclinarte hacia adelante en exceso'],
    },
  },
  step_up: {
    id: 'step_up',
    name: 'Step-Up',
    shortName: 'Step-Up',
    family: 'unilateral_knee_dominant_secondary',
    loadType: 'bodyweight',
    loadedVariant: 'double_dumbbell',
    startingLoad: { type: 'bodyweight' },
    restSeconds: 120,
    perSide: true,
    equipment: ['bench', 'bodyweight', 'dumbbell'],
    primaryMuscles: ['Glúteos', 'Cuádriceps'],
    secondaryMuscles: ['Core'],
    cues: ['Pie completo en el banco', 'Empuja con el talón', 'Baja controlada'],
    howTo: {
      prep: 'Banco o cajón a una altura donde la rodilla quede aproximadamente a 90°. Apoya el pie completo.',
      movement: 'Sube empujando con la pierna de arriba, sin impulsarte con la de abajo. Baja controlada.',
      rom: 'Extiende la cadera completamente arriba; baja hasta apoyar suavemente.',
      avoid: ['Impulsarte con la pierna de abajo', 'Dejarte caer al bajar', 'Usar una altura demasiado alta al principio'],
    },
  },

  // ── Familia bisagra ──────────────────────────────────────
  db_rdl: {
    id: 'db_rdl',
    name: 'Peso muerto rumano con mancuernas',
    shortName: 'RDL',
    family: 'hip_hinge',
    loadType: 'double_dumbbell',
    startingLoad: { type: 'double_dumbbell', lbPerHand: 15 },
    restSeconds: 150,
    equipment: ['dumbbell'],
    primaryMuscles: ['Isquiotibiales', 'Glúteos'],
    secondaryMuscles: ['Espalda baja'],
    cues: ['Lleva la cadera atrás', 'Espalda neutra', 'Mancuernas pegadas a la pierna'],
    howTo: {
      prep: 'De pie con una mancuerna en cada mano frente a los muslos. Rodillas ligeramente flexionadas y fijas.',
      movement: 'Empuja la cadera hacia atrás dejando que las mancuernas bajen pegadas a la pierna. Sube extendiendo la cadera.',
      rom: 'Baja hasta sentir un estiramiento claro en los isquiotibiales sin que la espalda se redondee — normalmente a media espinilla.',
      avoid: ['Convertirlo en una sentadilla', 'Redondear la espalda baja', 'Separar las mancuernas del cuerpo'],
    },
  },
  bb_rdl: {
    id: 'bb_rdl',
    name: 'Peso muerto rumano con barra',
    shortName: 'RDL barra',
    family: 'hip_hinge',
    loadType: 'barbell',
    startingLoad: null,
    restSeconds: 150,
    equipment: ['barbell', 'plates'],
    primaryMuscles: ['Isquiotibiales', 'Glúteos'],
    secondaryMuscles: ['Espalda baja'],
    cues: ['Cadera atrás', 'Espalda neutra', 'Barra pegada a la pierna'],
    howTo: {
      prep: 'Barra frente a los muslos, agarre a la anchura de los hombros, rodillas ligeramente flexionadas.',
      movement: 'Cadera atrás, barra rozando la pierna, hasta sentir estiramiento en isquiotibiales. Sube extendiendo la cadera.',
      rom: 'Aproximadamente hasta media espinilla, sin perder la espalda neutra.',
      avoid: ['Redondear la espalda', 'Separar la barra del cuerpo'],
    },
    requiresBarbell: true,
  },
  kb_rdl: {
    id: 'kb_rdl',
    name: 'Peso muerto rumano con kettlebell',
    shortName: 'RDL kettlebell',
    family: 'hip_hinge',
    loadType: 'single_dumbbell',
    startingLoad: { type: 'single_dumbbell', lb: 20 },
    restSeconds: 150,
    equipment: ['kettlebell'],
    primaryMuscles: ['Isquiotibiales', 'Glúteos'],
    secondaryMuscles: ['Espalda baja'],
    cues: ['Cadera atrás', 'Espalda neutra', 'Peso pegado al cuerpo'],
    howTo: {
      prep: 'Kettlebell sujeta con ambas manos frente a los muslos.',
      movement: 'Empuja la cadera hacia atrás y baja el peso pegado a la pierna.',
      rom: 'Hasta sentir estiramiento en isquiotibiales manteniendo la espalda neutra.',
      avoid: ['Flexionar demasiado las rodillas', 'Redondear la espalda'],
    },
  },

  // ── Empuje / tracción ────────────────────────────────────
  one_arm_db_row: {
    id: 'one_arm_db_row',
    name: 'Remo a una mano con mancuerna',
    shortName: 'Remo',
    family: 'horizontal_pull',
    loadType: 'single_dumbbell',
    startingLoad: { type: 'single_dumbbell', lb: 15 },
    restSeconds: 120,
    perSide: true,
    equipment: ['dumbbell', 'bench'],
    primaryMuscles: ['Dorsal', 'Espalda media'],
    secondaryMuscles: ['Bíceps'],
    cues: ['Espalda plana', 'Tira con el codo', 'Sin rotar el torso'],
    howTo: {
      prep: 'Una rodilla y una mano apoyadas en el banco. Espalda plana, casi paralela al suelo. Mancuerna en la mano libre.',
      movement: 'Tira del codo hacia la cadera, llevando la mancuerna hacia el costado. Baja controlada estirando el brazo.',
      rom: 'Estira completamente abajo y lleva el codo ligeramente por detrás del torso arriba.',
      avoid: ['Rotar el torso para levantar más peso', 'Encoger el hombro hacia la oreja', 'Tirar con la mano en vez del codo'],
    },
  },
  cable_row: {
    id: 'cable_row',
    name: 'Remo en polea',
    shortName: 'Remo en polea',
    family: 'horizontal_pull',
    loadType: 'cable',
    startingLoad: null,
    restSeconds: 120,
    equipment: ['cable'],
    primaryMuscles: ['Dorsal', 'Espalda media'],
    secondaryMuscles: ['Bíceps'],
    cues: ['Pecho alto', 'Tira con el codo', 'Hombros abajo'],
    howTo: {
      prep: 'Sentada frente a la polea baja, pecho alto y rodillas ligeramente flexionadas.',
      movement: 'Tira del agarre hacia el abdomen llevando los codos pegados al cuerpo.',
      rom: 'Estira completamente al frente sin redondear la espalda; lleva los codos por detrás del torso.',
      avoid: ['Balancear el torso', 'Encoger los hombros'],
    },
  },
  db_bench_press: {
    id: 'db_bench_press',
    name: 'Press de banca con mancuernas',
    shortName: 'Press banca',
    family: 'horizontal_push',
    loadType: 'double_dumbbell',
    startingLoad: { type: 'double_dumbbell', lbPerHand: 10 },
    restSeconds: 120,
    equipment: ['dumbbell', 'bench'],
    primaryMuscles: ['Pectoral'],
    secondaryMuscles: ['Tríceps', 'Hombro anterior'],
    cues: ['Omóplatos juntos', 'Codos a 45°', 'Baja controlada'],
    howTo: {
      prep: 'Tumbada en el banco, pies firmes en el suelo, omóplatos juntos y apoyados.',
      movement: 'Baja las mancuernas de forma controlada hasta la altura del pecho y empuja arriba sin bloquear bruscamente.',
      rom: 'Baja hasta que los codos queden ligeramente por debajo de la línea del torso, sin forzar el hombro.',
      avoid: ['Abrir los codos a 90°', 'Rebotar las mancuernas en el pecho', 'Despegar los omóplatos'],
    },
  },
  db_floor_press: {
    id: 'db_floor_press',
    name: 'Press en el suelo con mancuernas',
    shortName: 'Floor Press',
    family: 'horizontal_push',
    loadType: 'double_dumbbell',
    startingLoad: { type: 'double_dumbbell', lbPerHand: 10 },
    restSeconds: 120,
    equipment: ['dumbbell'],
    primaryMuscles: ['Pectoral'],
    secondaryMuscles: ['Tríceps'],
    cues: ['Codos a 45°', 'Tríceps toca el suelo', 'Empuje controlado'],
    howTo: {
      prep: 'Tumbada en el suelo con rodillas flexionadas, mancuernas sobre el pecho.',
      movement: 'Baja hasta que el tríceps toque el suelo y empuja arriba.',
      rom: 'El suelo limita el recorrido: es una opción más amable para el hombro.',
      avoid: ['Dejar caer los brazos', 'Abrir demasiado los codos'],
    },
  },
  db_shoulder_press: {
    id: 'db_shoulder_press',
    name: 'Press de hombro con mancuernas',
    shortName: 'Press hombro',
    family: 'vertical_push',
    loadType: 'double_dumbbell',
    startingLoad: { type: 'double_dumbbell', lbPerHand: 5 },
    restSeconds: 90,
    equipment: ['dumbbell'],
    primaryMuscles: ['Hombros'],
    secondaryMuscles: ['Tríceps', 'Core'],
    cues: ['Costillas abajo', 'Empuja arriba', 'Sin arquear la espalda'],
    howTo: {
      prep: 'Sentada o de pie, mancuernas a la altura de los hombros, palmas al frente.',
      movement: 'Empuja las mancuernas arriba hasta casi extender los codos. Baja controlada a la altura de la oreja.',
      rom: 'Sube hasta casi bloquear el codo; baja hasta que el codo quede algo por debajo del hombro.',
      avoid: ['Arquear la espalda baja para empujar', 'Bloquear el codo con golpe', 'Subir los hombros hacia las orejas'],
    },
  },
  half_kneeling_db_press: {
    id: 'half_kneeling_db_press',
    name: 'Press de hombro a una mano de rodillas',
    shortName: 'Press unilateral',
    family: 'vertical_push',
    loadType: 'single_dumbbell',
    startingLoad: { type: 'double_dumbbell', lbPerHand: 5 },
    restSeconds: 90,
    perSide: true,
    equipment: ['dumbbell'],
    primaryMuscles: ['Hombros'],
    secondaryMuscles: ['Core'],
    cues: ['Costillas abajo', 'Glúteo activo', 'Empuje vertical'],
    howTo: {
      prep: 'Media rodilla en el suelo, mancuerna en la mano del lado de la rodilla apoyada.',
      movement: 'Empuja vertical sin dejar que las costillas se abran.',
      rom: 'Hasta casi extender el codo arriba.',
      avoid: ['Arquear la espalda', 'Inclinarte de lado'],
    },
  },
  db_lateral_raise: {
    id: 'db_lateral_raise',
    name: 'Elevación lateral',
    shortName: 'Elevación lateral',
    family: 'lateral_delt',
    loadType: 'double_dumbbell',
    startingLoad: { type: 'double_dumbbell', lbPerHand: 5 },
    restSeconds: 60,
    equipment: ['dumbbell'],
    primaryMuscles: ['Deltoides lateral'],
    secondaryMuscles: [],
    cues: ['Sube a la altura del hombro', 'Codo ligeramente flexionado', 'Sin impulso'],
    howTo: {
      prep: 'De pie, mancuernas ligeras a los costados.',
      movement: 'Eleva los brazos a los lados hasta la altura de los hombros y baja controlada.',
      rom: 'Hasta la horizontal; no hace falta subir más.',
      avoid: ['Usar impulso del torso', 'Encoger los hombros'],
    },
  },

  // ── Polea / aislamiento ──────────────────────────────────
  cable_hip_abduction: {
    id: 'cable_hip_abduction',
    name: 'Abducción de cadera en polea',
    shortName: 'Abducción',
    family: 'hip_abduction',
    loadType: 'cable',
    startingLoad: null,
    restSeconds: 85,
    perSide: true,
    equipment: ['cable', 'ankle_strap'],
    primaryMuscles: ['Glúteo medio'],
    secondaryMuscles: [],
    cues: ['Torso quieto', 'Abre desde la cadera', 'Vuelve controlada'],
    howTo: {
      prep: 'Tobillera en la pierna externa, polea baja. Sujétate de algo firme.',
      movement: 'Abre la pierna hacia afuera sin inclinar el torso. Vuelve controlada sin dejar caer el peso.',
      rom: 'Abre hasta donde puedas sin mover la pelvis; el recorrido es corto por naturaleza.',
      avoid: ['Inclinar el torso al lado contrario', 'Usar impulso', 'Rotar la pierna hacia afuera'],
    },
  },
  side_lying_hip_abduction: {
    id: 'side_lying_hip_abduction',
    name: 'Abducción tumbada de lado',
    shortName: 'Abducción tumbada',
    family: 'hip_abduction',
    loadType: 'bodyweight',
    startingLoad: { type: 'bodyweight' },
    restSeconds: 75,
    perSide: true,
    equipment: ['bodyweight'],
    primaryMuscles: ['Glúteo medio'],
    secondaryMuscles: [],
    cues: ['Cadera apilada', 'Sube sin rotar', 'Controla la bajada'],
    howTo: {
      prep: 'Tumbada de lado con las caderas apiladas una sobre otra.',
      movement: 'Eleva la pierna de arriba sin rotar la cadera hacia atrás.',
      rom: 'Recorrido corto y controlado.',
      avoid: ['Rotar la pelvis hacia atrás', 'Usar impulso'],
    },
  },
  cable_glute_kickback: {
    id: 'cable_glute_kickback',
    name: 'Patada de glúteo en polea',
    shortName: 'Patada glúteo',
    family: 'hip_extension_isolation',
    loadType: 'cable',
    startingLoad: null,
    restSeconds: 85,
    perSide: true,
    equipment: ['cable', 'ankle_strap'],
    primaryMuscles: ['Glúteo mayor'],
    secondaryMuscles: ['Isquiotibiales'],
    cues: ['Costillas abajo', 'Extiende la cadera', 'Sin arquear la espalda'],
    howTo: {
      prep: 'Tobillera puesta, polea baja, sujétate con las manos e inclina ligeramente el torso.',
      movement: 'Lleva la pierna hacia atrás extendiendo la cadera, apretando el glúteo al final.',
      rom: 'Extiende hasta donde el glúteo haga el trabajo, sin arquear la espalda para ganar rango.',
      avoid: ['Arquear la zona lumbar', 'Rotar la pelvis', 'Usar impulso'],
    },
  },
  cable_pull_through: {
    id: 'cable_pull_through',
    name: 'Pull-through en polea',
    shortName: 'Pull-through',
    family: 'hip_extension_isolation',
    loadType: 'cable',
    startingLoad: null,
    restSeconds: 85,
    equipment: ['cable'],
    primaryMuscles: ['Glúteos'],
    secondaryMuscles: ['Isquiotibiales'],
    cues: ['Cadera atrás', 'Espalda neutra', 'Aprieta glúteos arriba'],
    howTo: {
      prep: 'De espaldas a la polea baja, cuerda entre las piernas.',
      movement: 'Lleva la cadera atrás y luego extiéndela apretando glúteos.',
      rom: 'Bisagra de cadera completa sin redondear la espalda.',
      avoid: ['Convertirlo en sentadilla', 'Tirar con los brazos'],
    },
  },
  glute_bridge_bw: {
    id: 'glute_bridge_bw',
    name: 'Puente de glúteo',
    shortName: 'Puente de glúteo',
    family: 'hip_extension_isolation',
    loadType: 'bodyweight',
    loadedVariant: 'single_dumbbell',
    startingLoad: { type: 'bodyweight' },
    restSeconds: 75,
    equipment: ['bodyweight'],
    primaryMuscles: ['Glúteo mayor'],
    secondaryMuscles: [],
    cues: ['Talones firmes', 'Aprieta arriba', 'Espalda baja neutra'],
    howTo: {
      prep: 'Boca arriba, rodillas flexionadas, pies apoyados cerca de los glúteos.',
      movement: 'Eleva la cadera apretando los glúteos y baja controlada.',
      rom: 'Hasta alinear rodilla-cadera-hombro.',
      avoid: ['Arquear la espalda baja', 'Empujar con las puntas'],
    },
  },

  // ── Core ─────────────────────────────────────────────────
  cable_crunch: {
    id: 'cable_crunch',
    name: 'Crunch en polea',
    shortName: 'Crunch polea',
    family: 'core_flexion',
    loadType: 'cable',
    startingLoad: null,
    restSeconds: 75,
    equipment: ['cable'],
    primaryMuscles: ['Recto abdominal'],
    secondaryMuscles: ['Oblicuos'],
    cues: ['Flexiona la columna', 'Cadera quieta', 'Sube controlada'],
    howTo: {
      prep: 'De rodillas frente a la polea alta, cuerda junto a la frente.',
      movement: 'Flexiona la columna llevando las costillas hacia la pelvis. La cadera casi no se mueve.',
      rom: 'Baja hasta acercar los codos a los muslos; sube controlada sin perder tensión.',
      avoid: ['Convertirlo en una bisagra de cadera', 'Tirar con los brazos', 'Usar impulso'],
    },
  },
  reverse_crunch: {
    id: 'reverse_crunch',
    name: 'Crunch inverso',
    shortName: 'Crunch inverso',
    family: 'core_flexion',
    loadType: 'bodyweight',
    startingLoad: { type: 'bodyweight' },
    restSeconds: 75,
    equipment: ['bodyweight'],
    primaryMuscles: ['Recto abdominal'],
    secondaryMuscles: [],
    cues: ['Despega la pelvis', 'Sin impulso', 'Baja lenta'],
    howTo: {
      prep: 'Boca arriba, manos a los costados, rodillas flexionadas sobre la cadera.',
      movement: 'Lleva las rodillas hacia el pecho despegando la pelvis del suelo con control.',
      rom: 'Recorrido corto: lo importante es despegar la pelvis, no llegar lejos.',
      avoid: ['Usar impulso con las piernas', 'Empujar con las manos', 'Arquear la espalda al bajar'],
    },
  },
  pallof_press: {
    id: 'pallof_press',
    name: 'Pallof Press',
    shortName: 'Pallof',
    family: 'anti_rotation_core',
    loadType: 'cable',
    startingLoad: null,
    restSeconds: 75,
    perSide: true,
    equipment: ['cable'],
    primaryMuscles: ['Core (antirrotación)'],
    secondaryMuscles: ['Oblicuos'],
    cues: ['Resiste la rotación', 'Costillas abajo', 'Extiende lento'],
    howTo: {
      prep: 'De pie de lado a la polea, a la altura del pecho, agarre con ambas manos frente al esternón.',
      movement: 'Extiende los brazos al frente resistiendo la rotación que hace la polea. Vuelve al pecho.',
      rom: 'Extensión completa de brazos manteniendo el torso perfectamente quieto.',
      avoid: ['Dejar que el torso rote', 'Contener la respiración', 'Usar demasiado peso'],
    },
  },
  half_kneeling_pallof_press: {
    id: 'half_kneeling_pallof_press',
    name: 'Pallof Press de rodillas',
    shortName: 'Pallof de rodillas',
    family: 'anti_rotation_core',
    loadType: 'cable',
    startingLoad: null,
    restSeconds: 75,
    perSide: true,
    equipment: ['cable'],
    primaryMuscles: ['Core (antirrotación)'],
    secondaryMuscles: ['Glúteos'],
    cues: ['Glúteo activo', 'Costillas abajo', 'Torso quieto'],
    howTo: {
      prep: 'Media rodilla en el suelo, de lado a la polea.',
      movement: 'Extiende los brazos resistiendo la rotación.',
      rom: 'Extensión completa manteniendo la pelvis quieta.',
      avoid: ['Rotar el torso', 'Sentarte sobre el talón'],
    },
  },
  dead_bug: {
    id: 'dead_bug',
    name: 'Dead Bug',
    shortName: 'Dead Bug',
    family: 'anti_extension_core',
    loadType: 'bodyweight',
    startingLoad: { type: 'bodyweight' },
    restSeconds: 60,
    perSide: true,
    equipment: ['bodyweight'],
    primaryMuscles: ['Core (antiextensión)'],
    secondaryMuscles: [],
    cues: ['Espalda baja pegada al suelo', 'Movimiento lento', 'Respira'],
    howTo: {
      prep: 'Boca arriba, brazos arriba y rodillas sobre la cadera a 90°.',
      movement: 'Baja un brazo y la pierna contraria manteniendo la espalda baja pegada al suelo. Alterna.',
      rom: 'Baja solo hasta donde la espalda siga pegada al suelo.',
      avoid: ['Que la espalda baja se despegue', 'Ir rápido', 'Contener la respiración'],
    },
  },
};

// ─────────────────────────────────────────────────────────────
// SUSTITUCIONES POR FAMILIA
// ─────────────────────────────────────────────────────────────
// Solo sustituciones biomecánicamente sensatas dentro de la misma familia.

export const FAMILY_SUBSTITUTIONS = {
  hip_thrust: ['hip_thrust_bb', 'hip_thrust_db', 'glute_bridge_db'],
  squat: ['goblet_squat', 'db_front_squat', 'heel_elevated_goblet_squat'],
  unilateral_knee_dominant: ['bulgarian_split_squat', 'reverse_lunge', 'split_squat', 'step_up'],
  unilateral_knee_dominant_secondary: ['step_up', 'reverse_lunge', 'split_squat'],
  hip_hinge: ['db_rdl', 'bb_rdl', 'kb_rdl'],
  horizontal_pull: ['one_arm_db_row', 'cable_row'],
  horizontal_push: ['db_bench_press', 'db_floor_press'],
  vertical_push: ['db_shoulder_press', 'half_kneeling_db_press'],
  hip_extension_isolation: ['cable_glute_kickback', 'cable_pull_through', 'glute_bridge_bw'],
  hip_abduction: ['cable_hip_abduction', 'side_lying_hip_abduction'],
  core_flexion: ['cable_crunch', 'reverse_crunch'],
  anti_rotation_core: ['pallof_press', 'half_kneeling_pallof_press'],
  anti_extension_core: ['dead_bug'],
  lateral_delt: ['db_lateral_raise'],
};

// ─────────────────────────────────────────────────────────────
// SLOTS Y ENTRENAMIENTOS
// ─────────────────────────────────────────────────────────────
// Un "slot" es una posición del programa (p. ej. "el hip thrust principal").
// El ejercicio concreto que ocupa el slot puede cambiar por sustitución sin
// perder el historial: el historial se guarda por exerciseId, el slot solo
// dice qué toca hacer hoy.
//
// hip_thrust_main aparece en A y en C a propósito: comparte estado de
// progresión porque es el mismo slot.

/** @type {Record<string, {id:import('../types.js').WorkoutId, name:string, subtitle:string, optional?:boolean, slots:any[], conditioningMinutes?:number}>} */
export const WORKOUTS = {
  A: {
    id: 'A',
    name: 'Workout A',
    subtitle: 'Glúteos + Cuádriceps',
    slots: [
      { slotId: 'hip_thrust_main', defaultExerciseId: 'hip_thrust_db', priority: 1, learn: { sets: 2, repMin: 10, repMax: 12 }, main: { sets: 3, repMin: 8, repMax: 12 } },
      { slotId: 'squat_main', defaultExerciseId: 'goblet_squat', priority: 1, learn: { sets: 2, repMin: 8, repMax: 10 }, main: { sets: 3, repMin: 8, repMax: 12 } },
      { slotId: 'lunge', defaultExerciseId: 'reverse_lunge', priority: 1, learn: { sets: 2, repMin: 8, repMax: 12 }, main: { sets: 2, repMin: 8, repMax: 12 } },
      { slotId: 'abduction', defaultExerciseId: 'cable_hip_abduction', priority: 2, learn: { sets: 1, repMin: 12, repMax: 20 }, main: { sets: 2, repMin: 12, repMax: 20 } },
      { slotId: 'core_flexion_cable', defaultExerciseId: 'cable_crunch', priority: 3, learn: { sets: 2, repMin: 10, repMax: 15 }, main: { sets: 2, repMin: 10, repMax: 15 } },
    ],
  },
  B: {
    id: 'B',
    name: 'Workout B',
    subtitle: 'Cadena posterior + Tren superior',
    slots: [
      { slotId: 'hinge_main', defaultExerciseId: 'db_rdl', priority: 1, learn: { sets: 2, repMin: 8, repMax: 10 }, main: { sets: 3, repMin: 8, repMax: 12 } },
      { slotId: 'row_main', defaultExerciseId: 'one_arm_db_row', priority: 1, learn: { sets: 2, repMin: 10, repMax: 12 }, main: { sets: 3, repMin: 8, repMax: 12 } },
      { slotId: 'press_main', defaultExerciseId: 'db_bench_press', priority: 1, learn: { sets: 2, repMin: 8, repMax: 10 }, main: { sets: 3, repMin: 8, repMax: 12 } },
      { slotId: 'shoulder_press', defaultExerciseId: 'db_shoulder_press', priority: 2, learn: { sets: 2, repMin: 8, repMax: 12 }, main: { sets: 2, repMin: 8, repMax: 12 } },
      { slotId: 'anti_rotation', defaultExerciseId: 'pallof_press', priority: 3, learn: { sets: 2, repMin: 10, repMax: 15 }, main: { sets: 2, repMin: 10, repMax: 15 } },
    ],
  },
  C: {
    id: 'C',
    name: 'Workout C',
    subtitle: 'Glúteos + Piernas',
    slots: [
      { slotId: 'hip_thrust_main', defaultExerciseId: 'hip_thrust_db', priority: 1, learn: { sets: 2, repMin: 10, repMax: 12 }, main: { sets: 3, repMin: 8, repMax: 12 } },
      { slotId: 'bulgarian', defaultExerciseId: 'bulgarian_split_squat', priority: 1, learn: { sets: 2, repMin: 6, repMax: 8 }, main: { sets: 3, repMin: 8, repMax: 12 } },
      { slotId: 'step_up', defaultExerciseId: 'step_up', priority: 1, learn: { sets: 2, repMin: 8, repMax: 12 }, main: { sets: 2, repMin: 8, repMax: 12 } },
      { slotId: 'kickback', defaultExerciseId: 'cable_glute_kickback', priority: 2, learn: { sets: 1, repMin: 12, repMax: 20 }, main: { sets: 2, repMin: 12, repMax: 20 } },
      { slotId: 'core_flexion_floor', defaultExerciseId: 'reverse_crunch', priority: 3, learn: { sets: 2, repMin: 10, repMax: 15 }, main: { sets: 2, repMin: 10, repMax: 15 } },
    ],
  },
  D: {
    id: 'D',
    name: 'Sculpt + Move',
    subtitle: 'Sesión opcional',
    optional: true,
    conditioningMinutes: [10, 15],
    slots: [
      { slotId: 'bonus_abduction', defaultExerciseId: 'cable_hip_abduction', priority: 2, learn: { sets: 2, repMin: 15, repMax: 20 }, main: { sets: 2, repMin: 15, repMax: 20 } },
      { slotId: 'bonus_lateral', defaultExerciseId: 'db_lateral_raise', priority: 2, learn: { sets: 2, repMin: 12, repMax: 20 }, main: { sets: 2, repMin: 12, repMax: 20 } },
      { slotId: 'bonus_kickback', defaultExerciseId: 'cable_glute_kickback', priority: 2, learn: { sets: 2, repMin: 15, repMax: 20 }, main: { sets: 2, repMin: 15, repMax: 20 } },
      { slotId: 'bonus_deadbug', defaultExerciseId: 'dead_bug', priority: 3, learn: { sets: 2, repMin: 8, repMax: 12 }, main: { sets: 2, repMin: 8, repMax: 12 } },
    ],
  },
};

/** Ejercicios cuya tendencia se muestra en Progreso. */
export const TRACKED_EXERCISE_IDS = [
  'hip_thrust_db', 'hip_thrust_bb', 'goblet_squat', 'db_rdl',
  'one_arm_db_row', 'db_bench_press', 'bulgarian_split_squat',
];

/** Máquinas válidas para el calentamiento y el acondicionamiento del bonus. */
export const CARDIO_OPTIONS = [
  { key: 'hasTreadmill', label: 'Caminadora' },
  { key: 'hasBike', label: 'Bicicleta fija' },
  { key: 'hasRowErg', label: 'Remo (RowErg)' },
  { key: 'hasSkiErg', label: 'SkiErg' },
];

export const WARMUP_MINUTES = 5;

/** Segundos estimados por serie (ejecución) para calcular duración. */
export const SECONDS_PER_SET_EXECUTION = 45;

/**
 * Resuelve el ejercicio que ocupa un slot hoy.
 * @param {any} slot
 * @param {Record<string,string>} slotOverrides
 * @param {Record<string,string>} [sessionSubstitutions]
 */
export function resolveSlotExerciseId(slot, slotOverrides = {}, sessionSubstitutions = {}) {
  return sessionSubstitutions[slot.slotId] || slotOverrides[slot.slotId] || slot.defaultExerciseId;
}

/** @param {string} id */
export function getExercise(id) {
  const ex = EXERCISES[id];
  if (!ex) throw new Error(`Ejercicio desconocido: ${id}`);
  return ex;
}

/**
 * Prescripción (series y rango de reps) para un slot en una semana dada.
 * @param {any} slot @param {number} week
 */
export function getSlotPrescription(slot, week) {
  return slot[getPrescriptionKey(week)];
}

/** Duración estimada de un entrenamiento en minutos. */
export function estimateWorkoutMinutes(slots, week, includeWarmup = true) {
  let seconds = includeWarmup ? WARMUP_MINUTES * 60 : 0;
  for (const slot of slots) {
    const p = getSlotPrescription(slot, week);
    const ex = getExercise(slot.defaultExerciseId);
    const sets = p.sets * (ex.perSide ? 2 : 1);
    seconds += sets * SECONDS_PER_SET_EXECUTION + Math.max(0, sets - 1) * ex.restSeconds;
  }
  return Math.round(seconds / 60);
}
