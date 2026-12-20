import { useState } from 'react'
import { ProfileAvatar } from '../components/ProfileAvatar'
import { useCloud } from '../services/cloud'
import '../styles/settings.css'
import { GeminiSettings } from '../components/GeminiSettings'
import '../styles/chat.css'

export default function SettingsPage() {
  const { user, pending, error, signOut } = useCloud()
  const [leaving, setLeaving] = useState(false)
  const [logoutError, setLogoutError] = useState('')

  async function leave() {
    setLeaving(true)
    setLogoutError('')
    try { await signOut() } catch { setLogoutError('Não foi possível sair. Verifique sua conexão e tente novamente.'); setLeaving(false) }
  }

  return <section className="settings-page" aria-label="Configurações da conta">
    <GeminiSettings/>
    <div className="settings-card panel">
      <div className="settings-card-heading"><div><span className="settings-kicker">SUA CONTA</span><h2>Perfil</h2><p>Informações da conta conectada.</p></div></div>
      <div className="settings-profile"><ProfileAvatar email={user.email} image={user.image} large/><div className="settings-identity"><span>E-MAIL</span><strong>{user.email}</strong></div></div>
    </div>
    <div className="settings-card panel settings-session">
      <div><span className="settings-kicker">ACESSO</span><h2>Sessão</h2><p>Encerre sua sessão neste dispositivo.</p></div>
      {pending && <p className="settings-notice" role="status">Aguarde o término do salvamento para sair.</p>}
      {error && <p className="settings-notice">Exporte suas alterações e recarregue a página antes de sair.</p>}
      {logoutError && <p className="settings-error" role="alert">{logoutError}</p>}
      <button className="settings-logout" type="button" disabled={pending || !!error || leaving} onClick={() => void leave()}>{leaving ? 'Saindo…' : 'Sair da conta'}<span aria-hidden="true">↗</span></button>
    </div>
  </section>
}
