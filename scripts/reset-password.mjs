import { hashPassword } from 'better-auth/crypto'
import { execFileSync } from 'node:child_process'
import { mkdir, writeFile, unlink } from 'node:fs/promises'
import { createInterface } from 'node:readline/promises'
import { randomUUID } from 'node:crypto'
import path from 'node:path'

if (!process.stdin.isTTY || !process.stdout.isTTY) throw new Error('Execute este comando em um terminal interativo.')
const local = process.argv.includes('--local')
const rl = createInterface({ input: process.stdin, output: process.stdout })
const email = (await rl.question('E-mail da conta: ')).trim().toLowerCase()
rl.close()
if (!email || email.length > 254 || !email.includes('@')) throw new Error('E-mail inválido.')
async function readSecret(prompt) {
  process.stdout.write(prompt)
  process.stdin.setRawMode(true); process.stdin.resume(); process.stdin.setEncoding('utf8')
  let value = ''
  try {
    return await new Promise((resolve, reject) => {
      function onData(chunk) {
        for (const char of chunk) {
          if (char === '\u0003') { cleanup(); reject(new Error('Cancelado.')); return }
          if (char === '\r' || char === '\n') { cleanup(); process.stdout.write('\n'); resolve(value); return }
          if (char === '\u007f' || char === '\b') value = value.slice(0, -1)
          else if (char >= ' ') value += char
        }
      }
      function onEnd() { cleanup(); reject(new Error('Entrada interrompida.')) }
      function cleanup() { process.stdin.off('data', onData); process.stdin.off('end', onEnd) }
      process.stdin.on('data', onData); process.stdin.on('end', onEnd)
    })
  } finally { process.stdin.setRawMode(false); process.stdin.pause() }
}
const password = await readSecret('Nova senha (não será exibida): ')
if (password.length < 12 || password.length > 128) throw new Error('A senha precisa ter entre 12 e 128 caracteres.')
if (password !== await readSecret('Confirme a senha: ')) throw new Error('As senhas não coincidem.')
const hash = await hashPassword(password)
const quote = value => `'${value.replaceAll("'", "''")}'`
// Invalidate sessions first; if the update fails, the old password still works but sessions do not.
const sql = `DELETE FROM session WHERE userId = (SELECT id FROM "user" WHERE email = ${quote(email)});\nUPDATE account SET password = ${quote(hash)}, updatedAt = unixepoch() * 1000 WHERE providerId = 'credential' AND userId = (SELECT id FROM "user" WHERE email = ${quote(email)});\nSELECT changes() AS updated_accounts;\n`
const dir = path.resolve('.wrangler', 'reset')
await mkdir(dir, { recursive: true })
const file = path.join(dir, `${randomUUID()}.sql`)
try {
  await writeFile(file, sql, { mode: 0o600 })
  const cli = path.resolve('node_modules', 'wrangler', 'bin', 'wrangler.js')
  execFileSync(process.execPath, [cli, 'd1', 'execute', 'g-finance', local ? '--local' : '--remote', '--file', file], { stdio: 'inherit' })
  console.log('Confira updated_accounts: 1 confirma a alteração; 0 significa que a conta não foi encontrada.')
} finally { await unlink(file).catch(() => {}) }
