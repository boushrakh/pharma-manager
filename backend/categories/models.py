from django.db import models

class Categorie(models.Model):
    nom = models.CharField(max_length=100, unique=True)
    description = models.TextField(blank=True)

    def __str__(self):
        return self.nom

class Medicament(models.Model): # <--- VERIFIE CETTE LIGNE
    nom = models.CharField(max_length=100)
    dci = models.CharField(max_length=100)
    categorie = models.ForeignKey(Categorie, on_delete=models.CASCADE)
    # ... le reste de tes champs ...