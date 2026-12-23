// LODE · puente (v266). El motor 3D es ejercicio3d-v2.js. Este archivo solo atiende a páginas de la v265 que sigan abiertas:
// piden el motor y el avatar de antes, y así reciben los nuevos. Se puede borrar cuando ya nadie use la v265.
import * as motor from './ejercicio3d-v2.js?v=215m266';
export * from './ejercicio3d-v2.js?v=215m266';
export const crearMotor = (cont, op = {}) => motor.crearMotor(cont, Object.assign({}, op, op.avatar ? { avatar: './assets/3d/avatar_prueba.glb?v=261' } : {}));
