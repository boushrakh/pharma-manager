import { useState, useEffect, useCallback } from 'react';

function App() {
  const [medicaments, setMedicaments] = useState([]);
  const [categories, setCategories] = useState([]); 
  const [ventes, setVentes] = useState([]); // Pour stocker l'historique des ventes
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false); 
  
  // État pour savoir si on est en train de modifier un produit
  const [editingMedId, setEditingMedId] = useState(null);

  // États pour la caisse
  const [selectedMedicament, setSelectedMedicament] = useState('');
  const [quantite, setQuantite] = useState(1);
  const [modePaiement, setModePaiement] = useState('ESPECE'); 
  const [messageStatus, setMessageStatus] = useState({ type: '', text: '' });

  // États pour le formulaire (Ajout ou Modification)
  const [newMed, setNewMed] = useState({
    nom: '', dci: '', forme: 'Comprimé', dosage: '500mg', 
    prix_vente: '', stock_actuel: '', categorie: ''
  });

  // 1. Fonction globale de rafraîchissement robuste
  const rafraichirToutesLesDonnees = useCallback(async () => {
    try {
      const resMed = await fetch('http://127.0.0.1:8000/api/v1/medicaments/');
      if (resMed.ok) setMedicaments(await resMed.json());

      const resCat = await fetch('http://127.0.0.1:8000/api/v1/categories/');
      if (resCat.ok) setCategories(await resCat.json());

      const resVentes = await fetch('http://127.0.0.1:8000/api/v1/ventes/');
      if (resVentes.ok) setVentes(await resVentes.json());
    } catch (error) {
      console.error("Erreur de rafraîchissement:", error);
    }
  }, []);

  // 2. Chargement initial
  useEffect(() => {
    let active = true;
    const chargerInitiale = async () => {
      try {
        const resMed = await fetch('http://127.0.0.1:8000/api/v1/medicaments/');
        if (resMed.ok && active) setMedicaments(await resMed.json());

        const resCat = await fetch('http://127.0.0.1:8000/api/v1/categories/');
        if (resCat.ok && active) setCategories(await resCat.json());

        const resVentes = await fetch('http://127.0.0.1:8000/api/v1/ventes/');
        if (resVentes.ok && active) setVentes(await resVentes.json());
      } catch (error) {
        console.error("Erreur lors du chargement initial:", error);
      } finally {
        if (active) setLoading(false);
      }
    };
    chargerInitiale();
    return () => { active = false; };
  }, []); 

  // --- CALCULS DES STATISTIQUES EN TEMPS RÉEL ---
  const chiffreAffairesTotal = ventes.reduce((sum, v) => sum + parseFloat(v.total_ttc || 0), 0);
  
  const ventesEspece = ventes.filter(v => v.mode_paiement === 'ESPECE').length;
  const ventesCarte = ventes.filter(v => v.mode_paiement === 'CARTE').length;
  const ventesVirement = ventes.filter(v => v.mode_paiement === 'VIREMENT').length;
  
  // Calcul du pourcentage pour le graphique Tailwind
  const totalTransactions = ventes.length || 1; // Évite la division par zéro
  const pctEspece = (ventesEspece / totalTransactions) * 100;
  const pctCarte = (ventesCarte / totalTransactions) * 100;
  const pctVirement = (ventesVirement / totalTransactions) * 100;

  // 3. Soumission d'une vente
  const gererSoumissionVente = async (e) => {
    e.preventDefault();
    if (!selectedMedicament) {
      setMessageStatus({ type: 'erreur', text: '⚠️ Veuillez sélectionner un médicament.' });
      return;
    }

    const donneesVente = {
      mode_paiement: modePaiement,
      lignes: [{ medicament: parseInt(selectedMedicament), quantite: parseInt(quantite) }]
    };

    try {
      const response = await fetch('http://127.0.0.1:8000/api/v1/ventes/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(donneesVente),
      });

      const data = await response.json();

      if (response.ok) {
        setMessageStatus({ 
          type: 'succes', 
          text: `✅ Vente validée ! Total TTC: ${parseFloat(data.total_ttc).toFixed(2)} DH` 
        });
        setSelectedMedicament('');
        setQuantite(1);
        rafraichirToutesLesDonnees();
      } else {
        const erreurMsg = data.non_field_errors ? data.non_field_errors[0] : JSON.stringify(data);
        setMessageStatus({ type: 'erreur', text: `❌ Échec : ${erreurMsg}` });
      }
    } catch (err) { 
      console.error(err); 
      setMessageStatus({ type: 'erreur', text: '❌ Erreur de connexion.' });
    }
  };

  // 4. Ajouter OU Modifier un Médicament (Unifié)
  const gererFormulaireMedicament = async (e) => {
    e.preventDefault();

    const payload = {
      ...newMed,
      prix_vente: parseFloat(newMed.prix_vente),
      stock_actuel: parseInt(newMed.stock_actuel),
      categorie: newMed.categorie ? parseInt(newMed.categorie) : null
    };

    const estModification = editingMedId !== null;
    const url = estModification 
      ? `http://127.0.0.1:8000/api/v1/medicaments/${editingMedId}/`
      : 'http://127.0.0.1:8000/api/v1/medicaments/';
    
    const methode = estModification ? 'PUT' : 'POST';

    try {
      const response = await fetch(url, {
        method: methode,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        setIsModalOpen(false); 
        setEditingMedId(null);
        setNewMed({ nom: '', dci: '', forme: 'Comprimé', dosage: '500mg', prix_vente: '', stock_actuel: '', categorie: '' });
        rafraichirToutesLesDonnees(); 
      } else {
        const errors = await response.json();
        alert(`Erreur lors de l'enregistrement : ${JSON.stringify(errors)}`);
      }
    } catch (err) { 
      console.error(err); 
    }
  };

  // 5. Préparer la modification d'un médicament
  const ouvrirOutilModification = (med) => {
    setEditingMedId(med.id);
    setNewMed({
      nom: med.nom,
      dci: med.dci,
      forme: med.forme || 'Comprimé',
      dosage: med.dosage || '500mg',
      prix_vente: med.prix_vente,
      stock_actuel: med.stock_actuel,
      categorie: med.categorie || ''
    });
    setIsModalOpen(true);
  };

  // 6. Supprimer un médicament
  const gererSuppressionMedicament = async (id, nom) => {
    const confirmer = window.confirm(`Voulez-vous vraiment supprimer le médicament "${nom}" du stock ?`);
    if (!confirmer) return;

    try {
      const response = await fetch(`http://127.0.0.1:8000/api/v1/medicaments/${id}/`, {
        method: 'DELETE',
      });

      if (response.ok) {
        if (parseInt(selectedMedicament) === id) setSelectedMedicament('');
        rafraichirToutesLesDonnees();
      } else {
        alert("Impossible de supprimer ce médicament. Il est probablement lié à une vente existante.");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const afficherBadgePaiement = (mode) => {
    switch(mode) {
      case 'ESPECE': return '💵 Espèce';
      case 'CARTE': return '💳 Carte';
      case 'VIREMENT': return '🏦 Virement';
      default: return mode;
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-8 font-sans">
      {/* HEADER */}
      <header className="flex justify-between items-center mb-6 border-b pb-4">
        <div>
          <h1 className="text-3xl font-bold text-emerald-600 flex items-center gap-2">🧬 PharmaManager</h1>
          <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider mt-1">⚡ Système Opérationnel</p>
        </div>
        <button 
          onClick={() => {
            setEditingMedId(null);
            setNewMed({ nom: '', dci: '', forme: 'Comprimé', dosage: '500mg', prix_vente: '', stock_actuel: '', categorie: '' });
            setIsModalOpen(true);
          }}
          className="bg-emerald-600 hover:bg-emerald-700 text-white font-medium py-2 px-6 rounded-lg shadow-lg transition transform active:scale-95"
        >
          + Nouveau Médicament
        </button>
      </header>

      {/* BLOC DES STATISTIQUES GLOBALES */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div className="bg-gradient-to-br from-emerald-500 to-teal-600 p-5 rounded-xl shadow-sm text-white">
          <p className="text-xs font-semibold uppercase opacity-80">Chiffre d'Affaires Global</p>
          <p className="text-3xl font-black mt-1">{chiffreAffairesTotal.toFixed(2)} DH</p>
        </div>
        <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-100 flex flex-col justify-between">
          <div>
            <p className="text-xs font-bold uppercase text-slate-400">Volume de Transactions</p>
            <p className="text-3xl font-black text-slate-800 mt-1">{ventes.length} <span className="text-sm font-normal text-slate-400">ventes</span></p>
          </div>
        </div>
        <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-100">
          <p className="text-xs font-bold uppercase text-slate-400 mb-2">Méodes de Règlement (Graphique)</p>
          <div className="space-y-1.5 text-xs">
            <div>
              <div className="flex justify-between text-slate-600 mb-0.5"><span>💵 Espèce ({ventesEspece})</span><span>{pctEspece.toFixed(0)}%</span></div>
              <div className="w-full bg-slate-100 h-2 rounded-full"><div className="bg-emerald-500 h-2 rounded-full transition-all duration-500" style={{ width: `${pctEspece}%` }}></div></div>
            </div>
            <div>
              <div className="flex justify-between text-slate-600 mb-0.5"><span>💳 Carte ({ventesCarte})</span><span>{pctCarte.toFixed(0)}%</span></div>
              <div className="w-full bg-slate-100 h-2 rounded-full"><div className="bg-blue-500 h-2 rounded-full transition-all duration-500" style={{ width: `${pctCarte}%` }}></div></div>
            </div>
            <div>
              <div className="flex justify-between text-slate-600 mb-0.5"><span>🏦 Virement ({ventesVirement})</span><span>{pctVirement.toFixed(0)}%</span></div>
              <div className="w-full bg-slate-100 h-2 rounded-full"><div className="bg-amber-500 h-2 rounded-full transition-all duration-500" style={{ width: `${pctVirement}%` }}></div></div>
            </div>
          </div>
        </div>
      </div>

      {/* MODAL (Formulaire d'ajout ou modification) */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="bg-emerald-600 p-4 text-white flex justify-between items-center">
              <h2 className="text-lg font-bold">
                {editingMedId ? '✏️ Modifier le produit' : '📦 Ajouter un produit en stock'}
              </h2>
              <button className="text-xl font-bold hover:text-slate-200" onClick={() => setIsModalOpen(false)}>✕</button>
            </div>
            <form onSubmit={gererFormulaireMedicament} className="p-6 grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="text-sm font-semibold text-slate-600 block mb-1">Nom Commercial</label>
                <input required className="w-full p-2.5 border rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none" value={newMed.nom} onChange={e => setNewMed({...newMed, nom: e.target.value})} placeholder="Ex: Doliprane" />
              </div>
              <div>
                <label className="text-sm font-semibold text-slate-600 block mb-1">DCI</label>
                <input required className="w-full p-2.5 border rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none" value={newMed.dci} onChange={e => setNewMed({...newMed, dci: e.target.value})} placeholder="Ex: Paracétamol" />
              </div>
              <div>
                <label className="text-sm font-semibold text-slate-600 block mb-1">Catégorie</label>
                <select className="w-full p-2.5 border rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none" value={newMed.categorie} onChange={e => setNewMed({...newMed, categorie: e.target.value})}>
                  <option value="">-- Sans Catégorie --</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}
                </select>
              </div>
              <div>
                <label className="text-sm font-semibold text-slate-600 block mb-1">Prix de Vente (DH)</label>
                <input type="number" step="0.01" min="0" required className="w-full p-2.5 border rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none" value={newMed.prix_vente} onChange={e => setNewMed({...newMed, prix_vente: e.target.value})} placeholder="0.00" />
              </div>
              <div>
                <label className="text-sm font-semibold text-slate-600 block mb-1">Stock Actuel</label>
                <input type="number" min="0" required className="w-full p-2.5 border rounded-lg focus:ring-2 focus:ring-emerald-500 focus:outline-none" value={newMed.stock_actuel} onChange={e => setNewMed({...newMed, stock_actuel: e.target.value})} placeholder="0" />
              </div>
              <button type="submit" className="col-span-2 bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-lg font-bold mt-4 transition shadow-md">
                {editingMedId ? 'Enregistrer les modifications' : 'Enregistrer en Stock'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* DASHBOARD LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* LISTE DES MEDICAMENTS */}
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-xl font-bold text-slate-800">📋 Tableau des Stocks</h2>
          {loading ? (
            <p className="text-slate-500">Chargement...</p>
          ) : medicaments.length === 0 ? (
            <div className="text-center bg-white p-8 rounded-xl shadow-sm border border-dashed border-slate-300">
              <p className="text-slate-400 mb-2">Aucun médicament en stock actuellement.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {medicaments.map((med) => {
                const estEnRupture = med.stock_actuel === 0;
                const estStockBas = med.stock_actuel > 0 && med.stock_actuel <= 5;

                return (
                  <div key={med.id} className="bg-white p-5 rounded-xl shadow-sm border border-slate-100 flex flex-col justify-between">
                    <div>
                      <div className="flex justify-between items-start gap-2">
                        <div>
                          <h3 className="text-lg font-bold text-slate-900">{med.nom}</h3>
                          <p className="text-xs text-slate-400">{med.dci} - {med.forme}</p>
                        </div>
                        
                        <div className="flex flex-col items-end gap-2">
                          <div className="flex gap-1">
                            <button 
                              onClick={() => ouvrirOutilModification(med)}
                              className="text-slate-400 hover:text-blue-600 transition p-1 rounded hover:bg-blue-50 text-sm"
                              title="Modifier les détails"
                            >
                              ✏️
                            </button>
                            <button 
                              onClick={() => gererSuppressionMedicament(med.id, med.nom)}
                              className="text-slate-400 hover:text-rose-600 transition p-1 rounded hover:bg-rose-50 text-sm"
                              title="Supprimer du stock"
                            >
                              🗑️
                            </button>
                          </div>

                          {/* Badges */}
                          {estEnRupture && <span className="text-rose-500 bg-rose-50 px-2 py-0.5 rounded text-xs font-bold">⚠️ Rupture</span>}
                          {estStockBas && <span className="text-amber-600 bg-amber-50 px-2 py-0.5 rounded text-xs font-bold">⚠️ Stock Bas</span>}
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex justify-between items-center">
                      <span className="text-2xl font-black text-emerald-600">
                        {parseFloat(med.prix_vente).toFixed(2)} <span className="text-xs font-normal text-slate-500">DH</span>
                      </span>
                      
                      <span className={`text-sm font-semibold px-2 py-1 rounded ${
                        estEnRupture ? 'bg-red-50 text-red-600' : 
                        estStockBas ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-700'
                      }`}>
                        Stock: {med.stock_actuel} u
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* CAISSE ET HISTORIQUE */}
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 h-fit">
            <h2 className="text-xl font-bold text-slate-800 mb-4 flex items-center gap-2">🛒 Caisse Tactile</h2>
            
            {messageStatus.text && (
              <div className={`p-3 mb-4 rounded-lg text-sm font-medium ${
                messageStatus.type === 'succes' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'
              }`}>
                {messageStatus.text}
              </div>
            )}

            <form onSubmit={gererSoumissionVente} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">Sélectionner Produit</label>
                <select className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500" value={selectedMedicament} onChange={e => setSelectedMedicament(e.target.value)}>
                  <option value="">-- Choisir --</option>
                  {medicaments.map(m => (
                    <option key={m.id} value={m.id} disabled={m.stock_actuel === 0}>
                      {m.nom} ({m.stock_actuel} dispo)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">Quantité</label>
                <input type="number" min="1" className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500" value={quantite} onChange={e => setQuantite(Math.max(1, parseInt(e.target.value) || 1))} />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">Règlement</label>
                <select className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500" value={modePaiement} onChange={e => setModePaiement(e.target.value)}>
                  <option value="ESPECE">💵 Espèce</option>
                  <option value="CARTE">💳 Carte Bancaire</option>
                  <option value="VIREMENT">🏦 Virement</option>
                </select>
              </div>

              <button type="submit" className="w-full mt-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-4 rounded-lg shadow-sm transition">
                Enregistrer la vente
              </button>
            </form>
          </div>

          <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
            <h2 className="text-lg font-bold text-slate-800 mb-3 flex items-center gap-2">📜 Ventes Récentes</h2>
            {ventes.length === 0 ? (
              <p className="text-xs text-slate-400 italic">Aucune transaction enregistrée aujourd'hui.</p>
            ) : (
              <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                {ventes.slice().reverse().map((v) => (
                  <div key={v.id} className="flex justify-between items-center p-3 bg-slate-50 rounded-lg border border-slate-100 text-sm">
                    <div>
                      <p className="font-semibold text-slate-700">Réf: #00{v.id}</p>
                      <p className="text-xs text-slate-400">{afficherBadgePaiement(v.mode_paiement)}</p>
                    </div>
                    <div className="text-right">
                      <span className="font-bold text-slate-900">{parseFloat(v.total_ttc).toFixed(2)} DH</span>
                      <p className="text-[10px] text-slate-400">Enregistré</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}

export default App;