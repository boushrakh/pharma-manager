from rest_framework import serializers
from .models import Categorie, Medicament

# 1. Serializer pour les Catégories (Sans le champ date_creation qui posait problème)
class CategorieSerializer(serializers.ModelSerializer):
    class Meta:
        model = Categorie
        fields = ['id', 'nom', 'description']

# 2. Serializer pour les Médicaments (On le remet pour corriger l'ImportError)
class MedicamentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Medicament
        fields = '__all__'
        