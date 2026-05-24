from django.db import models
from medicaments.models import Medicament

class Vente(models.Model):
    date_vente = models.DateTimeField(auto_now_add=True)
    total_ht = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    total_ttc = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    mode_paiement = models.CharField(max_length=50, choices=[
        ('ESPECE', 'Espèce'),
        ('CARTE', 'Carte Bancaire'),
        ('VIREMENT', 'Virement')
    ])

    class Meta:
        verbose_name = "Vente"
        ordering = ['-date_vente']

    def __str__(self):
        return f"Vente #{self.id} - {self.date_vente.strftime('%d/%m/%Y %H:%M')}"

class LigneVente(models.Model):
    vente = models.ForeignKey(Vente, related_name='lignes', on_delete=models.CASCADE)
    medicament = models.ForeignKey(Medicament, on_delete=models.PROTECT)
    quantite = models.PositiveIntegerField()
    prix_unitaire_snapshot = models.DecimalField(max_digits=10, decimal_places=2) # Prix au moment de la vente

    def __str__(self):
        return f"{self.quantite}x {self.medicament.nom}"