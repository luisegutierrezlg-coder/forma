/**
 * FORMA — modelo de dominio.
 *
 * Los tipos se declaran con JSDoc en lugar de TypeScript porque el proyecto
 * se ejecuta sin paso de compilación (ver README → "Stack"). `checkJs` en un
 * editor moderno (VS Code) valida estos tipos igual que un .ts.
 *
 * @typedef {'learn'|'build'|'progress'|'consolidate'} ProgramPhase
 * @typedef {'A'|'B'|'C'|'D'} WorkoutId
 * @typedef {'good'|'degraded'|'pain'} TechniqueStatus
 * @typedef {'low'|'normal'|'high'} EnergyLevel
 *
 * @typedef {{type:'bodyweight'}} BodyweightLoad
 * @typedef {{type:'single_dumbbell', lb:number}} SingleDumbbellLoad
 * @typedef {{type:'double_dumbbell', lbPerHand:number}} DoubleDumbbellLoad
 * @typedef {{type:'barbell', totalLb:number}} BarbellLoad
 * @typedef {{type:'cable_lb', lb:number}} CableLbLoad
 * @typedef {{type:'cable_level', level:number}} CableLevelLoad
 * @typedef {BodyweightLoad|SingleDumbbellLoad|DoubleDumbbellLoad|BarbellLoad|CableLbLoad|CableLevelLoad} LoadPrescription
 *
 * @typedef {Object} EquipmentProfile
 * @property {number[]} dumbbellWeightsLb
 * @property {number|null} barbellWeightLb
 * @property {number[]} availablePlateWeightsLb
 * @property {'lb'|'level'} cableMode
 * @property {number[]} cableValues
 * @property {boolean} hasBench
 * @property {boolean} hasKettlebells
 * @property {boolean} hasRowErg
 * @property {boolean} hasSkiErg
 * @property {boolean} hasBike
 * @property {boolean} hasTreadmill
 *
 * @typedef {Object} UserProfile
 * @property {number|null} heightCm
 * @property {number|null} startingWeightKg
 * @property {'beginner'} experience
 * @property {string[]} knownInjuries
 * @property {3} coreTrainingDays
 * @property {boolean} optionalDayEnabled
 * @property {number} maxSessionMinutes
 *
 * @typedef {Object} ProgramState
 * @property {string} programStartDate
 * @property {number} currentProgramWeek
 * @property {ProgramPhase} currentPhase
 * @property {WorkoutId} nextWorkout
 * @property {number} coreWorkoutsThisWeek
 * @property {number} completedCoreWorkouts
 * @property {number} completedBonusWorkouts
 * @property {boolean} recoveryMode
 * @property {boolean} onboardingCompleted
 * @property {Record<string,string>} slotOverrides  slotId -> exerciseId elegido
 * @property {Record<string,'accepted'|'declined'>} [transitionOffers]  slotId -> respuesta a una propuesta de cambio de variante
 * @property {boolean} programCompleted
 *
 * @typedef {Object} LoggedSet
 * @property {number} setNumber
 * @property {number} reps
 * @property {LoadPrescription} load
 * @property {0|1|2|3|4} rir
 * @property {boolean} [rirIsFourPlus]
 * @property {TechniqueStatus} technique
 * @property {string} completedAt
 * @property {boolean} [isCalibration]
 *
 * @typedef {Object} CompletedExercise
 * @property {string} slotId
 * @property {string} exerciseId
 * @property {string} exerciseName
 * @property {LoggedSet[]} sets
 * @property {boolean} [skipped]
 * @property {string} [substitutedFrom]
 * @property {boolean} [painReported]
 *
 * @typedef {Object} WorkoutSession
 * @property {string} id
 * @property {WorkoutId} workoutType
 * @property {number} programWeek
 * @property {ProgramPhase} phase
 * @property {string} startedAt
 * @property {string} [completedAt]
 * @property {number} [durationSeconds]
 * @property {EnergyLevel} energyBeforeWorkout
 * @property {CompletedExercise[]} exercises
 * @property {boolean} completed
 * @property {boolean} wasQuickWorkout
 * @property {boolean} wasRecoveryWorkout
 * @property {boolean} [fatigueSignal]
 *
 * @typedef {Object} ExercisePerformanceState
 * @property {string} exerciseId
 * @property {boolean} calibrated
 * @property {number} calibrationAttempts
 * @property {number} [exposures]  veces entrenado este ejercicio
 * @property {LoadPrescription} [currentWorkingLoad]
 * @property {number} [previousTotalReps]
 * @property {LoadPrescription} [nextRecommendedLoad]
 * @property {number} [targetTotalReps]
 * @property {TechniqueStatus} [lastTechniqueStatus]
 * @property {string} [lastExposureDate]
 * @property {boolean} [progressionDisabled]
 * @property {LoadPrescription} [startingLoad]
 *
 * @typedef {Object} ActiveWorkoutState
 * @property {string} sessionId
 * @property {WorkoutId} workoutType
 * @property {number} programWeek
 * @property {ProgramPhase} phase
 * @property {number} currentExerciseIndex
 * @property {number} currentSetIndex
 * @property {string[]} slotIds
 * @property {CompletedExercise[]} loggedExercises
 * @property {number} [restTimerEndTimestamp]
 * @property {number} [restTimerTotalSeconds]
 * @property {string} startedAt
 * @property {EnergyLevel} energyBeforeWorkout
 * @property {boolean} quickWorkout
 * @property {boolean} recoveryWorkout
 * @property {Record<string,number>} setsPlanned
 * @property {Record<string,string>} sessionSubstitutions
 */

/** Versión del esquema persistido. Incrementar SOLO con una migración en data/db.js */
// 1 → cargas de entrenamiento en kilogramos (versión inicial de prueba)
// 2 → cargas de entrenamiento en LIBRAS. El peso corporal sigue en kg.
export const SCHEMA_VERSION = 2;
