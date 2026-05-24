from rest_framework import serializers
from .models import Vente, LigneVente
from medicaments.models import Medicament

class LigneVenteSerializer(serializers.ModelSerializer):
    # On affiche le nom du médicament en lecture seule pour le frontend
    medicament_nom = serializers.ReadOnlyField(source='medicament.nom')

    class Meta:
        model = LigneVente
        fields = ['id', 'medicament', 'medicament_nom', 'quantite', 'prix_unitaire_snapshot']
        # Le prix snapshot sera calculé automatiquement par le backend, pas besoin de le forcer côté front
        extra_kwargs = {'prix_unitaire_snapshot': {'required': False}}

class VenteSerializer(serializers.ModelSerializer):
    lignes = LigneVenteSerializer(many=True)

    class Meta:
        model = Vente
        fields = ['id', 'date_vente', 'total_ht', 'total_ttc', 'mode_paiement', 'lignes']
        read_only_fields = ['total_ht', 'total_ttc']

    def create(self, validated_data):
        lignes_data = validated_data.pop('lignes')
        
        # 1. Créer la vente principale
        vente = Vente.objects.create(**validated_data)
        
        total_ht = 0
        
        # 2. Créer chaque ligne, calculer les totaux et déduire les stocks
        for ligne_data in lignes_data:
            medicament = ligne_data['medicament']
            quantite = ligne_data['quantite']
            
            # Vérification du stock disponible
            if medicament.stock_actuel < quantite:
                raise serializers.ValidationError(
                    f"Stock insuffisant pour {medicament.nom}. Disponible: {medicament.stock_actuel}"
                )
            
            # Snapshot du prix de vente actuel du médicament
            # (Ajuste 'prix_vente' si le champ s'appelle différemment dans ton Medicament model)
            prix_unitaire = medicament.prix_vente 
            
            # Calcul du sous-total pour cette ligne
            total_ht += prix_unitaire * quantite
            
            # Création de la ligne de vente
            LigneVente.objects.create(
                vente=vente,
                medicament=medicament,
                quantite=quantite,
                prix_unitaire_snapshot=prix_unitaire
            )
            
            # Déduction du stock du médicament
            medicament.stock_actuel -= quantite
            medicament.save()
            
        # 3. Mettre à jour les totaux de la vente (Ht et TTC, ici TTC = HT s'il n'y a pas de TVA configurée)
        vente.total_ht = total_ht
        vente.total_ttc = total_ht * 1.20  # Exemple avec une TVA à 20%, ou mets juste total_ht si pas de TVA
        vente.save()
        
        return vente