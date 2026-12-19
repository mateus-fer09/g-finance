import type { AppController } from '../hooks/useAppController'
import { formatPercent } from '../utils/distributions'
import { money } from '../utils/finance'
import { Icon } from './Icon'
import type { IconName } from './Icon'
export function Allocation({ app }: { app: AppController }) {
  const { activeProfile, amounts, navigate } = app
  return <section className="categories-section" aria-labelledby="categories-title"><div className="section-heading"><div><div className="section-kicker">SEU DINHEIRO EM EQUILÍBRIO</div><h2 id="categories-title">Distribuição da receita</h2><p>Perfil ativo: {activeProfile.name}</p></div><button type="button" className="text-button" onClick={() => navigate('distribuicoes')}>Gerenciar perfis <Icon name="arrow" size={16}/></button></div><div className="category-grid">{activeProfile.categories.map((category, index) => <article className={`category-card panel ${['coral', 'orange', 'pink', 'magenta'][index % 4]}`} key={index}><div className="category-top"><div className="category-icon"><Icon name={(['wallet', 'shield', 'growth', 'spark'] as IconName[])[index % 4]}/></div><span className="percent">{formatPercent(category.basisPoints)}%</span></div><h3>{category.name}</h3><p>Da sua receita mensal</p><div className="category-value">{money.format(amounts[index] / 100)}</div><div className="mini-track"><span style={{ width: `${category.basisPoints / 100}%` }}/></div><div className="category-bottom"><span>DA SUA RECEITA</span><Icon name="arrow" size={15}/></div></article>)}</div></section>
}
