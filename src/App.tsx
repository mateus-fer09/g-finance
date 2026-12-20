import { AlertProvider } from './components/AlertProvider'
import './styles/app.css'
import { AppLayout } from './components/AppLayout'
import { EntryModals } from './components/EntryModals'
import { useAppController } from './hooks/useAppController'
import { DashboardPage } from './pages/DashboardPage'
import { IncomePage } from './pages/IncomePage'
import { MovementsPage } from './pages/MovementsPage'
import BillsPage from './pages/BillsPage'
import CardsPage from './pages/CardsPage'
import GoalsPage from './pages/GoalsPage'
import ReportsPage from './pages/ReportsPage'
import DistributionPage from './pages/DistributionPage'
import { SavingsManager } from './pages/SavingsPage'
import { CloudProvider } from './services/cloud'
import SettingsPage from './pages/SettingsPage'
import ChatPage from './pages/ChatPage'

function AppContent() {
  const app = useAppController()
  return <AppLayout app={app}><div className="loaded-content">
    {app.screen === 'dashboard' && <DashboardPage app={app}/>}
    {app.screen === 'receitas' && <IncomePage app={app}/>}
    {app.screen === 'movimentacoes' && <MovementsPage app={app}/>}
    {app.screen === 'cartoes' && <CardsPage data={app.finance} onChange={app.saveFinance}/>}
    {app.screen === 'relatorios' && <ReportsPage data={app.finance}/>}
    {app.screen === 'metas' && <GoalsPage data={app.finance} month={app.month} onChange={app.saveFinance}/>}
    {app.screen === 'contas' && <BillsPage data={app.finance} month={app.month} onChange={app.saveFinance}/>}
    {app.screen === 'distribuicoes' && <DistributionPage settings={app.distributionSettings} onChange={app.saveDistributions}/>}
    {app.screen === 'configuracoes' && <SettingsPage/>}
    {app.screen === 'chat' && <ChatPage onSettings={() => app.navigate('configuracoes')}/>}
    {(app.screen === 'reserva' || app.screen === 'poupanca') && <SavingsManager key={app.screen} destination={app.screen === 'reserva' ? 'reserve' : 'savings'} month={app.month} data={app.finance} onChange={app.saveFinance}/>}
    <EntryModals app={app}/>
  </div></AppLayout>
}

export default function App() { return <CloudProvider><AlertProvider><AppContent/></AlertProvider></CloudProvider> }
