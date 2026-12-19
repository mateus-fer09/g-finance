import { useRef, useState } from 'react'
import { CustomSelect } from './CustomSelect'
import { findCategory, normalizeCategory } from '../utils/expenseCategories'

export function ExpenseCategoryField({ categories, value, onChange, onCreate }: { categories: string[]; value: string; onChange: (value: string) => void; onCreate: (name: string) => void }) {
 const [creating,setCreating] = useState(false); const [name,setName] = useState(''); const [error,setError] = useState('')
 const fieldRef = useRef<HTMLDivElement>(null)
 function focusSelect() { requestAnimationFrame(() => fieldRef.current?.querySelector<HTMLButtonElement>('[role="combobox"]')?.focus()) }
 function add() { const clean = normalizeCategory(name); if (!clean) { setError('Informe o nome da categoria.'); return } const existing = findCategory(categories,clean); if (existing) { setError('Essa categoria já existe. Selecione-a na lista.'); return } onCreate(clean); onChange(clean); setName(''); setError(''); setCreating(false); focusSelect() }
 return <div className="expense-category-field" ref={fieldRef}><CustomSelect label="Categoria do gasto" value={value} options={categories.map(category => ({ value: category, label: category }))} onChange={onChange} placeholder="Selecione uma categoria"/>{creating ? <div className="category-create"><label>Nova categoria<input value={name} maxLength={60} onChange={e => { setName(e.target.value); setError('') }} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add() } }} placeholder="Nome da categoria" autoFocus/></label><div className="category-create-actions"><button type="button" className="secondary-button" onClick={() => { setCreating(false); setError(''); focusSelect() }}>Cancelar</button><button type="button" className="secondary-button" onClick={add}>Adicionar</button></div>{error && <p className="form-error" role="alert">{error}</p>}</div> : <button className="text-button" type="button" onClick={() => setCreating(true)}>＋ Criar categoria</button>}</div>
}
