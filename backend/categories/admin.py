from django.contrib import admin
from .models import Categorie, Medicament

# Une configuration minimaliste pour éviter TOUTE erreur de nom de champ
@admin.register(Categorie)
class CategorieAdmin(admin.ModelAdmin):
    list_display = ('id', 'nom')
    search_fields = ('nom',)

@admin.register(Medicament)
class MedicamentAdmin(admin.ModelAdmin):
    # On ne met que 'nom' et 'dci' qui sont validés par ton premier formulaire admin
    list_display = ('nom', 'dci', 'categorie')
    search_fields = ('nom', 'dci')