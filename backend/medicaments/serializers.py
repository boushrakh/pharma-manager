from rest_framework import serializers
from .models import Medicament

class MedicamentSerializer(serializers.ModelSerializer):
    est_en_alerte = serializers.ReadOnlyField()
    categorie_nom = serializers.ReadOnlyField(source='categorie.nom')

    class Meta:
        model = Medicament
        fields = [
            'id', 'nom', 'dci', 'categorie', 'categorie_nom', 
            'forme', 'dosage', 'prix_achat', 'prix_vente', 
            'stock_actuel', 'stock_minimum', 'date_expiration', 
            'ordonnance_requise', 'est_actif', 'est_en_alerte'
        ]