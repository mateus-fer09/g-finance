import { Icon } from '../components/Icon'
import { EntryList } from '../components/EntryList'
import { Allocation } from '../components/Allocation'
import { money } from '../utils/finance'
import type { AppController } from '../hooks/useAppController'
export function IncomePage({ app }: { app: AppController }) {
 const { incomeTotal, startNew, income } = app
 return <><div className="income-overview panel"><div><div className="section-kicker">TOTAL DE RECEITAS</div><div className="total-value">{money.format(incomeTotal / 100)}</div><p>O valor recebido no mês selecionado.</p></div><button className="primary-button" onClick={() => startNew('income')}><Icon name="plus" size={18}/> Adicionar receita</button></div><Allocation app={app}/><section className="list-section"><div className="section-heading"><div><div className="section-kicker">SUAS ENTRADAS</div><h2>Receitas do mês</h2><p>Salário, freelance e outras fontes de receita.</p></div></div><div className="panel list-panel"><EntryList items={income} app={app}/></div></section></>
}
