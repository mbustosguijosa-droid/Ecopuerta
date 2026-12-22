import { LUZ_PRINCIPAL, PARED_FUERA, SALAS as S, SUELO_FUERA } from '../sistema/escena'

export const FUERA = { pared: PARED_FUERA, tabla: '#5a3a26', suelo: SUELO_FUERA, luz: LUZ_PRINCIPAL }
export const DENTRO = { luz: LUZ_PRINCIPAL }
export const SALAS: [string, string][] = [S.entrada, S.seguridad, S.lacadas, S.blanca, S.castellana, S.tuya]
