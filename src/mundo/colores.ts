import { LUZ_DENTRO, LUZ_PRINCIPAL, LUZ_RELLENO, PARED_FUERA, SALAS as S, SUELO_FUERA } from '../sistema/escena'

export const FUERA = { pared: PARED_FUERA, tabla: '#1d5263', metal: '#123f4e', suelo: SUELO_FUERA, calle: '#0f3c4b', luz: LUZ_PRINCIPAL, relleno: LUZ_RELLENO }
export const DENTRO = { luz: LUZ_PRINCIPAL, calida: LUZ_DENTRO }
export const SALAS: [string, string][] = [S.entrada, S.seguridad, S.lacadas, S.blanca, S.castellana, S.tuya]
