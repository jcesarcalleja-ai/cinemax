// Paso 3: guarda privado/perfil.json en Cloudflare KV, protegido por un código secreto (privado/codigo.txt).
// Uso (en el PC): node scripts/subir-perfil.mjs   → el iPhone ya activado recoge los cambios solo.
import { createHash, randomInt } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
const F = 'privado/codigo.txt'
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // sin letras que se confundan (I, L, O, 0, 1)
if (!existsSync(F)) writeFileSync(F, Array.from({ length: 12 }, () => ABC[randomInt(ABC.length)]).join(''))
const hash = createHash('sha256').update(readFileSync(F, 'utf8').trim()).digest('hex')
execSync(`npx -y wrangler@4.176.1 kv key put ${hash} --path ../privado/perfil.json --binding PERFILES --remote`, { cwd: 'worker', stdio: 'inherit' })
