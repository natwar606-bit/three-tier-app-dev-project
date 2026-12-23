import { useEffect, useState } from 'react';

const empty = { item: '', rate: '', party: '', bhav_date: '' };

export default function App() {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState(null);
  const [search, setSearch] = useState('');
  const [msg, setMsg] = useState('');

  const load = async () => {
    const q = search ? '?item=' + encodeURIComponent('%' + search + '%') : '';
    const res = await fetch('/api/bhav' + q);
    if (res.ok) setRows(await res.json());
    else setMsg('Data load nahi hua');
  };

  useEffect(() => { load(); }, [search]);

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const reset = () => { setForm(empty); setEditId(null); setMsg(''); };

  const save = async (e) => {
    e.preventDefault();
    const res = await fetch(editId ? '/api/bhav/' + editId : '/api/bhav', {
      method: editId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (!res.ok) return setMsg('Save nahi hua');
    reset();
    load();
  };

  const remove = async (id) => {
    if (!window.confirm('Delete karna hai?')) return;
    await fetch('/api/bhav/' + id, { method: 'DELETE' });
    load();
  };

  return (
    <main style={{ fontFamily: 'sans-serif', maxWidth: 700, margin: 'auto', padding: 16 }}>
      <h1>Masala Bhav Tracker</h1>
      <form onSubmit={save}>
        <input name="item" placeholder="Item" value={form.item} onChange={change} required />
        <input name="rate" type="number" step="0.01" min="0.01" placeholder="Bhav" value={form.rate} onChange={change} required />
        <input name="party" placeholder="Party" value={form.party} onChange={change} required />
        <input name="bhav_date" type="date" value={form.bhav_date} onChange={change} />
        <button>{editId ? 'Update' : 'Add'}</button>
        {editId && <button type="button" onClick={reset}>Cancel</button>}
      </form>
      <p>{msg}</p>
      <input placeholder="Item search (purane bhav)" value={search} onChange={(e) => setSearch(e.target.value)} />
      <table border="1" cellPadding="6" style={{ width: '100%', borderCollapse: 'collapse', marginTop: 8 }}>
        <thead>
          <tr><th>Date</th><th>Item</th><th>Bhav</th><th>Party</th><th>Action</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>{r.bhav_date}</td><td>{r.item}</td><td>{r.rate}</td><td>{r.party}</td>
              <td>
                <button onClick={() => { setForm(r); setEditId(r.id); }}>Edit</button>
                <button onClick={() => remove(r.id)}>Delete</button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}